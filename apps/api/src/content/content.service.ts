import { BadRequestException, ConflictException, Injectable, ForbiddenException } from '@nestjs/common';
import { Database } from '../core/database';
import { Access, isContentDeleteAuthorized } from '../core/security';
import { Actor, TeamAssignments, has, safeUser, contentCode } from '../core/types';
import { contentDto, contentUpdateDto, scriptDto, aiAssistDto, shootDto, versionDto, commentDto } from '../core/schemas';
import { suggestDeadlines, clientStatus, assertAssignment } from '../core/workflow';
import { audit } from '../core/audit';
import { TasksService } from '../tasks/tasks.module';
import { NotificationsService } from '../notifications/notifications.module';
@Injectable()
export class ContentService {
 async getStakeholders(tx: any, agencyId: string, c: any, extraUserIds: (string | undefined)[] = [], includeClient = false): Promise<string[]> {
  const management = await tx.user.findMany({
   where: {
    agencyId,
    active: true,
    deletedAt: null,
    role: {
     OR: [
      { isSuperAdmin: true },
      { name: { contains: 'Admin' } },
      { name: { contains: 'Developer' } },
      { systemKey: { in: ['SUPER_ADMIN', 'ADMIN', 'DEVELOPER'] } }
     ]
    }
   },
   select: { id: true }
  });
  const assignees = c?.assignees && typeof c.assignees === 'object' ? Object.values(c.assignees as Record<string, string>) : [];
  let clientUsers: string[] = [];
  if (includeClient && c?.clientId) {
   const cu = await tx.clientUser.findMany({ where: { clientId: c.clientId }, select: { userId: true } });
   clientUsers = cu.map((u: any) => u.userId);
  }
  return [...new Set([
   ...management.map((m: any) => m.id),
   ...assignees.filter(Boolean),
   ...(extraUserIds.filter(Boolean) as string[]),
   ...clientUsers
  ])];
 }

 constructor(private db:Database,private access:Access,private tasks:TasksService,private notices:NotificationsService){}
 async assignments(a:Actor,clientId:string,assignments:TeamAssignments) {
  for(const userId of [...new Set(Object.values(assignments).filter(Boolean))] as string[]) {
   const user=await this.access.internalUser(a,userId,clientId);
   try{assertAssignment(a,user.role);}catch(e:any){throw new ForbiddenException(e.message);}
  }
 }
 
 async delete(a: Actor, id: number) {
  if (!isContentDeleteAuthorized(a)) {
   throw new ForbiddenException('Only Admin, Super Admin, Developer, and SMM are authorized to delete content.');
  }
  const c = await this.access.content(a, id);
  return this.db.atomic(async tx => {
   await tx.contentItem.update({
    where: { id },
    data: { deletedAt: new Date() }
   });
   await tx.task.updateMany({
    where: { contentId: id, status: { notIn: ['COMPLETED', 'CANCELLED'] } },
    data: { status: 'CANCELLED' }
   });
   await audit(tx, a, 'content.deleted', 'content', String(id), {
    clientId: c.clientId,
    contentId: id,
    previous: { title: c.title, status: c.status }
   });
   const stakeholders = await this.getStakeholders(tx, a.agencyId, c);
   await this.notices.emit(
    tx,
    stakeholders,
    {
     event: 'content.deleted',
     title: 'Content Deleted',
     body: contentCode(id) + ' · ' + c.title + ' was deleted by ' + a.name,
     href: '/content',
     key: 'content:deleted:' + id + ':' + Date.now()
    },
    a.agencyId,
    a.id
   );
   return { ok: true, id };
  });
 }

 async list(a:Actor,q:Record<string,string>) {
  const filters:any={deletedAt:null,client:this.access.clientWhere(a)};
  if(q.clientId)filters.clientId=q.clientId;
  if(q.platform)filters.platform={contains:q.platform};
  if(q.type)filters.type=q.type;
  if(q.status&&!a.isClient)filters.status=q.status;
  if(q.from||q.to){filters.publishAt={...(q.from?{gte:new Date(q.from)}:{}),...(q.to?{lte:new Date(q.to)}:{})};}
  if(q.search)filters.OR=[{title:{contains:q.search}},{id:Number(q.search.replace('CNT-',''))||-1}];
  const records=await this.db.contentItem.findMany({where:filters,include:{client:{select:{id:true,name:true,color:true}},tasks:{select:{status:true,dueAt:true}},_count:{select:{versions:true,revisions:true}}},orderBy:{publishAt:'asc'},take:1000});
  return records.filter(c=>!q.assignee||Object.values(c.assignees as object).includes(q.assignee)).map(c=>({
   id:c.id,code:contentCode(c.id),clientId:c.clientId,client:c.client,title:c.title,type:c.type,platform:c.platform,pillar:c.pillar,publishAt:c.publishAt,
   status:a.isClient?clientStatus(c.status):c.status,reviewStage:a.isClient?undefined:c.reviewStage,
   assignees:a.isClient?undefined:c.assignees,overdue:a.isClient?undefined:c.tasks.some(t=>!['COMPLETED','CANCELLED'].includes(t.status)&&t.dueAt<new Date()),
   revision:c.revision,_count:a.isClient?undefined:c._count,requiresShoot:c.requiresShoot
  }));
 }
 async detail(a:Actor,id:number) {
  await this.access.content(a,id);
  const c=await this.db.contentItem.findUniqueOrThrow({where:{id},include:{
   client:{select:{id:true,name:true,color:true,brand:true,approvalRules:true}},script:true,shoot:true,
   tasks:{include:{assignee:{select:safeUser}},orderBy:{dueAt:'asc'}},
   versions:{include:{addedBy:{select:safeUser}},orderBy:{number:'desc'}},
   approvals:{include:{reviewer:{select:safeUser}},orderBy:{createdAt:'desc'}},
   revisions:{include:{requestedBy:{select:safeUser},assignee:{select:safeUser}},orderBy:{number:'desc'}},
   driveLinks:true,publishing:true,comments:{include:{author:{select:safeUser}},orderBy:{createdAt:'asc'}},
   history:{orderBy:{createdAt:'desc'}},metrics:{orderBy:{date:'desc'}},
   activities:{include:{actor:{select:safeUser}},orderBy:{createdAt:'desc'},take:100}
  }});
  if(!a.isClient)return {...c,code:contentCode(id)};
  return {
   id:c.id,code:contentCode(id),clientId:c.clientId,client:{id:c.client.id,name:c.client.name,color:c.client.color},
   title:c.title,platform:c.platform,type:c.type,pillar:c.pillar,publishAt:c.publishAt,status:clientStatus(c.status),
   revision:c.revision,script:c.sharedScript,caption:c.sharedCaption,hashtags:c.sharedHashtags,
   versions:c.versions.filter(v=>v.clientVisible).map(v=>({id:v.id,number:v.number,driveUrl:v.driveUrl,createdAt:v.createdAt})),
   approvals:c.approvals.filter(v=>v.stage.startsWith('CLIENT')).map(v=>({id:v.id,stage:v.stage,decision:v.decision,comment:v.comment,createdAt:v.createdAt,reviewer:{name:v.reviewer.name}})),
   revisions:c.revisions.filter(v=>v.source.startsWith('CLIENT')).map(v=>({id:v.id,number:v.number,comments:v.comments,timestampComments:v.timestampComments,referenceUrls:v.referenceUrls,status:v.status,createdAt:v.createdAt,completedAt:v.completedAt})),
   driveLinks:c.driveLinks.filter(v=>v.clientVisible).map(v=>({id:v.id,title:v.title,url:v.url,category:v.category,createdAt:v.createdAt})),
   comments:c.comments.filter(v=>v.clientVisible).map(v=>({id:v.id,body:v.body,timestamp:v.timestamp,referenceUrl:v.referenceUrl,author:{name:v.author.name},createdAt:v.createdAt})),
   publishing:c.publishing?{status:c.publishing.status,publishedUrl:c.publishing.publishedUrl,publishedAt:c.publishing.publishedAt,scheduledAt:c.publishing.scheduledAt,finalDriveUrl:c.publishing.finalDriveUrl,caption:c.publishing.caption,hashtags:c.publishing.hashtags}:null,
   activities:[],
   metrics:['PUBLISHED','ANALYTICS','REPORTING'].includes(c.status)?c.metrics:[]
  };
 }
 async create(a:Actor,raw:unknown) {
  this.access.internal(a);const d=contentDto.parse(raw),client=await this.access.client(a,d.clientId);
  if(!client.active)throw new BadRequestException('This client is archived.');
  await this.assignments(a,d.clientId,d.assignees);
  const deadlines={...suggestDeadlines(new Date(d.publishAt),client.deadlineOffsets as any),...d.deadlines};
  return this.db.atomic(async tx=>{
   const initialStatus = d.requiresShoot && d.assignees.writer ? 'SCRIPT_WRITING' : 'PLANNING';
   const c=await tx.contentItem.create({data:{...d,publishAt:new Date(d.publishAt),deadlines,status:initialStatus}});
   if(d.requiresShoot && d.assignees.writer)await this.tasks.system(tx,a,c,'SCRIPT',d.assignees.writer,deadlines.script);
   const superAdmins = await tx.user.findMany({ where: { agencyId: a.agencyId, active: true, role: { isSuperAdmin: true } }, select: { id: true } });
   const superAdminIds = superAdmins.map(s => s.id);
   let defaultThread = await tx.chatThread.findFirst({ where: { agencyId: a.agencyId, clientId: c.clientId, kind: 'CLIENT_INTERNAL' } });
   if (!defaultThread) {
    defaultThread = await tx.chatThread.findFirst({ where: { agencyId: a.agencyId, clientId: c.clientId } });
   }
   if (!defaultThread) {
    defaultThread = await tx.chatThread.create({ data: { agencyId: a.agencyId, clientId: c.clientId, title: client.name + ' · internal', kind: 'CLIENT_INTERNAL', clientVisible: false, members: { create: [...new Set([a.id, ...superAdminIds])].map(userId => ({ userId })) } } });
   }
   const ids = [...new Set([a.id, ...Object.values(d.assignees).filter(Boolean) as string[], ...superAdminIds])];
   for (const userId of ids) {
    await tx.chatMember.upsert({ where: { threadId_userId: { threadId: defaultThread.id, userId } }, create: { threadId: defaultThread.id, userId }, update: {} });
   }
   const code = contentCode(c.id);
   await tx.chatMessage.create({ data: { threadId: defaultThread.id, authorId: a.id, body: '🎬 New content planned: **' + code + ' · ' + c.title + '** (' + c.platform + ' · ' + c.type + ') · View at /content/' + c.id } });
   await tx.chatThread.update({ where: { id: defaultThread.id }, data: { updatedAt: new Date() } });
   const stakeholders = await this.getStakeholders(tx, a.agencyId, c, [d.assignees?.smm, d.assignees?.strategist, d.assignees?.writer, d.assignees?.videographer, d.assignees?.editor, d.assignees?.designer]);
    await this.notices.emit(tx, stakeholders, { event: 'content.created', title: 'Content Created', body: code + ' · ' + c.title + ' for ' + client.name, href: '/content/' + c.id, key: 'content:created:' + c.id + ':' + Date.now() }, a.agencyId, a.id);
   await tx.contentStatusHistory.create({data:{contentId:c.id,actorId:a.id,previous:'',next:c.status,event:'content.created'}});
   await audit(tx,a,'content.created','content',String(c.id),{clientId:c.clientId,contentId:c.id,next:{title:c.title,status:c.status}});
   return {id:c.id};
  });
 }
 async update(a:Actor,id:number,raw:unknown) {
  this.access.internal(a);const c=await this.access.content(a,id),d=contentUpdateDto.parse(raw);
  if(['PUBLISHED','ANALYTICS','REPORTING'].includes(c.status))throw new BadRequestException('Published content is immutable. Create new content for another post.');
  if(!has(a,'content.edit_all')&&(c.assignees as any).smm!==a.id)throw new ForbiddenException('Only the assigned SMM can change this plan.');
    if (d.assignees) {
   await this.assignments(a, c.clientId, d.assignees);
  }
  const { revision, ...data } = d as any;
  return this.db.atomic(async tx => {
   // When transitioning requiresShoot to true, unlock the scripting and shooting phase
   if (d.requiresShoot && !c.requiresShoot) {
    const writerId = (d.assignees as any)?.writer || (c.assignees as any)?.writer;
    // Set status to SCRIPT_WRITING if writer assigned, else PLANNING
    data.status = writerId ? 'SCRIPT_WRITING' : 'PLANNING';
    if (writerId) {
     const deadlines = (c.deadlines as any) || {};
     await this.tasks.system(tx, a, c, 'SCRIPT', writerId, deadlines.script || new Date(Date.now() + 86400000 * 3).toISOString());
    }
    // Cancel any premature edit/design tasks created when it had no shoot
    await tx.task.updateMany({
     where: { contentId: id, kind: { in: ['EDIT', 'DESIGN'] }, status: { notIn: ['COMPLETED'] } },
     data: { status: 'CANCELLED' }
    });
   }
   const updated = await tx.contentItem.updateMany({
    where: { id, revision },
    data: {
     ...data,
     ...(d.publishAt ? { publishAt: new Date(d.publishAt) } : {}),
     revision: { increment: 1 }
    }
   });
   if(!updated.count)throw new ConflictException('This content changed. Refresh before saving.');
   if(d.deadlines){for(const t of await tx.task.findMany({where:{contentId:id,status:{notIn:['COMPLETED','CANCELLED']}}})){const key:{[key:string]:string}={SCRIPT:'script',SHOOT:'shoot',EDIT:'edit',DESIGN:'edit',SMM_REVIEW:'internal',PUBLISH:'ready'};if(d.deadlines[key[t.kind]])await tx.task.update({where:{id:t.id},data:{dueAt:new Date(d.deadlines[key[t.kind]])}});}}
   await audit(tx,a,'content.updated','content',String(id),{clientId:c.clientId,contentId:id,next:{changedFields:Object.keys(data)}});
    const stakeholders = await this.getStakeholders(tx, a.agencyId, c);
    await this.notices.emit(tx, stakeholders, { event: 'content.updated', title: 'Content Plan Updated', body: contentCode(id) + ' · ' + (d.title || c.title) + ' was updated by ' + a.name, href: '/content/' + id, key: 'content:updated:' + id + ':' + Date.now() }, a.agencyId, a.id);
   return {ok:true};
  });
 }
 responsible(a:Actor,c:any,field:string,permission:string) {
  this.access.internal(a);this.access.permission(a,permission);
  if(!has(a,'content.edit_all')&&c.assignees[field]!==a.id)throw new ForbiddenException('Only the assigned team member can make this submission.');
 }
 async saveScript(a:Actor,id:number,raw:unknown) {
  const c=await this.access.content(a,id);
  if(!c.requiresShoot)throw new BadRequestException('Scripts are only enabled for content items that require a shoot.');
  this.responsible(a,c,'writer','script.write');const d=scriptDto.parse(raw);
  if(!['PLANNING','SCRIPT_WRITING'].includes(c.status))throw new BadRequestException('Request changes before editing a submitted script.');
  const {revision,...data}=d;
  return this.db.atomic(async tx=>{
   if(!(await tx.contentItem.updateMany({where:{id,revision},data:{revision:{increment:1}}})).count)throw new ConflictException('This content changed. Refresh and try again.');
   const old=await tx.script.findUnique({where:{contentId:id}});
   await tx.script.upsert({where:{contentId:id},create:{contentId:id,...data,updatedBy:a.id},update:{...data,updatedBy:a.id}});
   await audit(tx,a,'script.draft_saved','content',String(id),{clientId:c.clientId,contentId:id,previous:old?{hook:old.hook,body:old.body,cta:old.cta,caption:old.caption,hashtags:old.hashtags}:undefined,next:{hook:data.hook,body:data.body,cta:data.cta,caption:data.caption,hashtags:data.hashtags}});
    const stakeholders = await this.getStakeholders(tx, a.agencyId, c, [(c.assignees as any)?.smm]);
    await this.notices.emit(tx, stakeholders, { event: 'script.saved', title: 'Script Draft Saved', body: a.name + ' updated the script for ' + c.title, href: '/content/' + id, key: 'script:saved:' + id + ':' + Date.now() }, a.agencyId, a.id);
   return {ok:true};
  });
 }
 async aiAssist(a:Actor,id:number,raw:unknown) {
  const c=await this.access.content(a,id);
  this.responsible(a,c,'writer','script.write');
  const d=aiAssistDto.parse(raw);
  const geminiKey=process.env.GEMINI_API_KEY;
  const openAiKey=process.env.OPENAI_API_KEY;
  if(!geminiKey && !openAiKey) throw new BadRequestException('No AI API key found. Please set GEMINI_API_KEY or OPENAI_API_KEY in .env');

  const client=await this.db.client.findUnique({where:{id:c.clientId},select:{name:true,industry:true,brand:true}});
  const brand=(client?.brand as Record<string,any>)||{};

  const systemPrompt=`You are an elite creative director and social media copywriter for an agency.
Your task is to craft high-retention, on-brand content scripts and hooks.

BRAND IDENTITY & GUIDELINES:
- Client Name: ${client?.name || 'Brand'}
- Industry: ${client?.industry || 'Unknown'}
- Target Audience: ${brand.audience || 'General'}
- Brand Tone: ${brand.tone || 'Professional & engaging'}
- Brand Pillars: ${brand.pillars || 'N/A'}
- Guidelines / Dos: ${brand.dos || 'Keep it authentic and clear'}
- Avoid / Don'ts: ${brand.donts || 'Avoid generic corporate cliches'}

CONTENT CONTEXT:
- Post Title / Concept: "${c.title}"
- Format: ${c.type || 'Video / Reel'}
- Target Platform: ${c.platform || 'Instagram'}
- Content Pillar: ${c.pillar || 'General'}
- Creative Notes / Brief: ${c.notes || 'None provided'}
${d.customInstruction ? `- Specific Guidance: ${d.customInstruction}` : ''}

You MUST return pure, valid JSON ONLY without any markdown wrapping (no \`\`\`json).`;

  let userPrompt = '';
  if (d.mode === 'hooks') {
    userPrompt = `Generate 4 distinct, magnetic hook options (the first 1-3 seconds of the video/post) to stop the user from scrolling.
Current Draft Hook (if any): "${d.currentHook || ''}"

Return JSON matching:
{
  "hooks": [
    {
      "label": "Curiosity / Open Loop",
      "text": "The exact hook sentence.",
      "reason": "Why this works for the audience."
    },
    {
      "label": "Contrarian / Pattern Interrupt",
      "text": "The exact hook sentence.",
      "reason": "Why this works for the audience."
    },
    {
      "label": "Relatable Problem",
      "text": "The exact hook sentence.",
      "reason": "Why this works for the audience."
    },
    {
      "label": "Story / BTS",
      "text": "The exact hook sentence.",
      "reason": "Why this works for the audience."
    }
  ]
}`;
  } else if (d.mode === 'full_script') {
    userPrompt = `Draft a complete, production-ready script for this ${c.type} on ${c.platform}.
Format the body with clear scenes or visual/dialogue cues (e.g. [Visual: ...] Dialogue: ...).
Strictly match the brand tone: "${brand.tone || 'engaging'}".

Return JSON matching:
{
  "hook": "Magnetic opening line (0-3 sec)",
  "body": "Complete script body with beat-by-beat visual & dialogue directions.",
  "cta": "Clear call to action.",
  "caption": "Platform caption with engaging copy.",
  "hashtags": "3-8 targeted hashtags.",
  "creativeAngle": "Short explanation of the creative direction."
}`;
  } else if (d.mode === 'improve') {
    userPrompt = `Review and enhance the writer's current script draft to maximize retention and ensure brand alignment.

WRITER'S CURRENT DRAFT:
- Hook: "${d.currentHook || ''}"
- Body: "${d.currentBody || ''}"
- CTA: "${d.currentCta || ''}"
- Caption: "${d.currentCaption || ''}"

Return JSON matching:
{
  "hook": "Punchier, higher-retention hook",
  "body": "Polished, well-paced script body",
  "cta": "Stronger call to action",
  "caption": "Refined caption",
  "hashtags": "Optimized hashtags",
  "critique": "Constructive feedback on what was changed and improved."
}`;
  } else if (d.mode === 'caption') {
    userPrompt = `Generate 3 diverse caption options and relevant hashtags for this ${c.platform} post.
Current Hook/Topic: "${d.currentHook || c.title}"

Return JSON matching:
{
  "captions": [
    {
      "style": "Short & Punchy",
      "caption": "...",
      "hashtags": "..."
    },
    {
      "style": "Storytelling & Relatable",
      "caption": "...",
      "hashtags": "..."
    },
    {
      "style": "Value-packed & Educational",
      "caption": "...",
      "hashtags": "..."
    }
  ]
}`;
  }

  if (geminiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.7
          }
        })
      });
      if (res.ok) {
        const data: any = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          try {
            const parsed = JSON.parse(text);
            if (Array.isArray(parsed.hashtags)) parsed.hashtags = parsed.hashtags.join(' ');
            return parsed;
          } catch { return { raw: text }; }
        }
      } else {
        const err = await res.text();
        console.warn('Gemini request failed, checking OpenAI fallback:', err);
      }
    } catch (e) {
      console.warn('Gemini network error, checking OpenAI fallback:', e);
    }
  }

  if (openAiKey) {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + openAiKey
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      let msg = 'AI service failed to generate suggestions.';
      try {
        const errJson = JSON.parse(errText);
        if (errJson.error?.code === 'credit_balance_exhausted' || errJson.error?.type === 'insufficient_quota') {
          msg = 'OpenAI credit balance is $0. Please add credits at platform.openai.com/settings/organization/billing';
        } else if (errJson.error?.message) {
          msg = `OpenAI: ${errJson.error.message}`;
        }
      } catch {}
      throw new BadRequestException(msg);
    }

    const result: any = await response.json();
    const rawText = result.choices?.[0]?.message?.content || '{}';
    try {
      const parsed = JSON.parse(rawText);
      if (Array.isArray(parsed.hashtags)) parsed.hashtags = parsed.hashtags.join(' ');
      return parsed;
    } catch {
      return { raw: rawText };
    }
  }

  throw new BadRequestException('AI generation failed. Please verify your API key in .env');
 }
 async saveShoot(a:Actor,id:number,raw:unknown) {
  const c=await this.access.content(a,id);this.access.internal(a);
  if(!has(a,'content.edit_all')&&![ (c.assignees as any).videographer,(c.assignees as any).smm ].includes(a.id))throw new ForbiddenException('Only the SMM or assigned videographer can plan this shoot.');
  if(!['READY_FOR_SHOOT','SHOOT_SCHEDULED'].includes(c.status))throw new BadRequestException('This content is not ready for shoot planning.');
  const d=shootDto.parse(raw);
  return this.db.atomic(async tx=>{
   const shoot=await tx.shoot.upsert({where:{contentId:id},create:{...d,scheduledAt:new Date(d.scheduledAt),contentId:id},update:{...d,scheduledAt:new Date(d.scheduledAt)}});
   await audit(tx,a,'shoot.details_saved','shoot',shoot.id,{clientId:c.clientId,contentId:id,next:d});return shoot;
  });
 }
 async version(a:Actor,id:number,raw:unknown) {
  const c=await this.access.content(a,id);const assigned=(c.assignees as any);this.responsible(a,c,assigned.editor?'editor':'designer','edit.submit');
  if(!['EDITING','INTERNAL_CHANGES','CLIENT_CHANGES'].includes(c.status))throw new BadRequestException('A new version can be added during editing or revision.');
  const d=versionDto.parse(raw);
  return this.db.atomic(async tx=>{
   if(!(await tx.contentItem.updateMany({where:{id,revision:d.revision},data:{revision:{increment:1}}})).count)throw new ConflictException('This content changed. Refresh before adding another version.');
   const latest=await tx.contentVersion.aggregate({where:{contentId:id},_max:{number:true}});
   const version=await tx.contentVersion.create({data:{contentId:id,number:(latest._max.number||0)+1,driveUrl:d.url,notes:d.notes,addedById:a.id}});
   await audit(tx,a,'edit.version_added','version',version.id,{clientId:c.clientId,contentId:id,next:{number:version.number,url:d.url}});
   const stakeholders = await this.getStakeholders(tx, a.agencyId, c, [(c.assignees as any)?.smm]);
   await this.notices.emit(tx, stakeholders, { event: 'edit.version_added', title: 'New Cut Uploaded', body: 'Version V' + version.number + ' uploaded for ' + c.title + ' by ' + a.name, href: '/content/' + id, key: 'version:added:' + id + ':' + version.number + ':' + Date.now() }, a.agencyId, a.id);
   return version;
  });
 }
 async comment(a:Actor,id:number,raw:unknown) {
  const c=await this.access.content(a,id);const d=commentDto.parse(raw);
  return this.db.atomic(async tx=>{
   const comment=await tx.contentComment.create({data:{...d,contentId:id,authorId:a.id,clientVisible:a.isClient||d.clientVisible}});
   await audit(tx,a,'content.commented','comment',comment.id,{clientId:c.clientId,contentId:id,clientVisible:a.isClient||d.clientVisible});
   const stakeholders = await this.getStakeholders(tx, a.agencyId, c, undefined, a.isClient || d.clientVisible);
   await this.notices.emit(tx, stakeholders, { event: 'content.commented', title: 'New Comment on ' + c.title, body: a.name + ': ' + d.body.slice(0, 100), href: '/content/' + id, key: 'content:comment:' + id + ':' + comment.id + ':' + Date.now() }, a.agencyId, a.id);
   return comment;
  });
 }
}

