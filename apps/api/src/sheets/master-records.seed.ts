export interface DropdownOption {
  label: string;
  color?: 'emerald' | 'amber' | 'sky' | 'violet' | 'rose' | 'indigo' | 'orange' | 'teal' | 'pink' | 'slate';
}

export interface ColumnDropdownConfig {
  options: DropdownOption[];
  allowCustom?: boolean;
}

export interface SeedCell {
  v?: string | number;
  f?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  bg?: string;
  align?: 'left' | 'center' | 'right';
  format?: 'text' | 'currency' | 'percent' | 'number';
  fontSize?: number;
}

export interface SeedSheetTab {
  id: string;
  name: string;
  color?: string;
  rowCount: number;
  colCount: number;
  colWidths: Record<string, number>;
  colDropdowns?: Record<string, ColumnDropdownConfig>;
  frozenHeader?: boolean;
  data: Record<string, SeedCell>;
  isLocked?: boolean;
}

export interface SeedWorkbookData {
  seedVersion: number;
  activeTab: string;
  tabs: SeedSheetTab[];
  isLocked?: boolean;
}

export const MASTER_SEED_VERSION = 2;

const FORMAT_OPTIONS: DropdownOption[] = [
  { label: 'Reel', color: 'violet' },
  { label: 'Carousel', color: 'sky' },
  { label: 'Trial Reel', color: 'pink' },
  { label: 'Static Creative', color: 'orange' },
  { label: 'Statics', color: 'orange' },
  { label: 'Story', color: 'teal' },
  { label: 'None', color: 'slate' },
  { label: '—', color: 'slate' },
];

const WORKFLOW_STATUS_OPTIONS: DropdownOption[] = [
  { label: 'Done', color: 'emerald' },
  { label: 'Pending', color: 'amber' },
  { label: 'In progress', color: 'indigo' },
  { label: 'Approved', color: 'teal' },
  { label: 'Discart', color: 'rose' },
  { label: '-----', color: 'slate' },
];

const SCHEDULED_STATUS_OPTIONS: DropdownOption[] = [
  { label: 'Posted', color: 'emerald' },
  { label: 'Scheduled', color: 'sky' },
  { label: 'Pending', color: 'amber' },
  { label: 'In Review', color: 'violet' },
  { label: '-------', color: 'slate' },
];

const SCRIPT_STATUS_OPTIONS: DropdownOption[] = [
  { label: 'Approved', color: 'emerald' },
  { label: 'Pending', color: 'amber' },
  { label: 'In Progress', color: 'indigo' },
  { label: 'Draft', color: 'slate' },
];

const PENDING_EDIT_STATUS_OPTIONS: DropdownOption[] = [
  { label: 'Done', color: 'emerald' },
  { label: 'In progress', color: 'indigo' },
  { label: 'Pending', color: 'amber' },
  { label: 'Discart', color: 'rose' },
  { label: '-----', color: 'slate' },
];

function colLetter(idx: number): string {
  let letter = '';
  let n = idx;
  while (n >= 0) {
    letter = String.fromCharCode((n % 26) + 65) + letter;
    n = Math.floor(n / 26) - 1;
  }
  return letter;
}

/**
 * RFC-4180 compliant CSV parser supporting quoted commas and embedded newlines.
 */
function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows;
}

function buildTabFromCsv(opts: {
  id: string;
  name: string;
  color: string;
  csv: string;
  colWidths: Record<string, number>;
  colDropdowns: Record<string, ColumnDropdownConfig>;
  centerCols?: string[];
  subHeaderRows?: number[];
}): SeedSheetTab {
  const parsed = parseCsvRows(opts.csv.trim());
  const data: Record<string, SeedCell> = {};
  let maxCols = 1;
  const centerSet = new Set(opts.centerCols || []);
  const subHeaders = new Set(opts.subHeaderRows || []);

  parsed.forEach((row, rIdx) => {
    const rowNum = rIdx + 1;
    // Trim trailing empty cells per row
    let lastNonEmpty = row.length - 1;
    while (lastNonEmpty >= 0 && row[lastNonEmpty] === '') {
      lastNonEmpty--;
    }
    maxCols = Math.max(maxCols, lastNonEmpty + 1);

    for (let cIdx = 0; cIdx <= lastNonEmpty; cIdx++) {
      const val = row[cIdx];
      if (!val) continue;
      const col = colLetter(cIdx);
      const isHeader = rIdx === 0 || subHeaders.has(rowNum);
      data[`${col}${rowNum}`] = {
        v: val,
        bold: isHeader,
        bg: isHeader ? '#f1f5f9' : undefined,
        align: isHeader || centerSet.has(col) ? 'center' : 'left',
      };
    }
  });

  return {
    id: opts.id,
    name: opts.name,
    color: opts.color,
    rowCount: Math.max(parsed.length + 15, 45),
    colCount: Math.max(maxCols + 2, 12),
    colWidths: opts.colWidths,
    colDropdowns: opts.colDropdowns,
    frozenHeader: true,
    data,
  };
}

const WAYCAY_CSV = `
Date,Day,Format,Content Title,Scripts / Creative Direction,Reference ,Shoot,Clips uploaded,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-11-19,Thursday,Reel,Why I Started WayCay,"Founder shares the story, vision, and purpose behind starting WayCay.",,Done ,Done ,-----,Done ,Posted ,
2026-11-20,Friday,Reel,network reel,,,Done ,Done ,-----,Done ,Posted ,
2026-11-21,Saturday,Reel,--,,,-----,-----,-----,-----,-------, 
2026-11-22,Sunday,Reel,GTA Reel ,,,Done ,Done ,-----,Done ,Posted ,
2026-11-23,Monday,Carousel,not every trip needs a crowd,less crowd more connection,,-----,-----,Done ,-----,Posted ,
2026-11-24,Tuesday,Reel,why your travel itinerary should be personalised ,,,Done ,Done ,-----,Done ,Posted ,
2026-11-25,Wednesday,—,—,—,,-----,-----,-----,-----,-------,
2026-11-26,Thursday,Reel,whats your  travel vibe,,,Done ,Done ,-----,Done ,Posted ,
2026-11-27,Friday,Reel,where to go in Goa for Relaxing Holiday,,,Done ,Done ,-----,Done ,Posted ,
2026-11-28,Saturday,"Carousel
", 2027 buket List ( informative -private trip),7 countries that deserve a spot on your 2027  Bucket list,,-----,-----,Done ,-----,Posted ,
2026-11-29,Sunday,—,—,—,,-----,-----,-----,-----,-------,
2026-11-30,Monday,Carousel,Private trip 7 places with price,,,-----,-----,Done ,-----,Posted ,
2026-12-01,Tuesday,—,—,—,,-----,-----,-----,-----,-------,
2026-12-02,Wednesday,—,—,—,,-----,-----,-----,-----,-------,
2026-12-03,Thursday,Reel,Thailand on paper nromal,,,Done ,Done ,-----,Done ,Posted ,
2026-12-04,Friday,Trial Reel ,Vietnam on paper  300 View ,,,Done ,Done ,-----,Done ,Posted ,
2026-12-05,Saturday,Reel,Vietnam Reel from trial to normal,,,Done ,Done ,-----,Done ,Posted ,
2026-12-06,Sunday,Trial Reel ,Bali Traveler A & Traveler B 150 views ,—,,Done ,Done ,-----,Done ,Posted ,
2026-12-07,Monday,Reel,Bali Traveler A & Traveler B  ,,,Done ,Done ,-----,Done ,Posted ,
2026-12-08,Tuesday,Reel,Sri Lanka Traveler A & Traveler B,,,Done ,Done ,-----,Done ,Posted ,
2026-12-09,Wednesday,—,—,—,,-----,-----,-----,,,
2026-12-10,Thursday,Reel,AI Hook Video 1,,,-----,-----,-----,,,
2026-12-11,Friday,Reel,AI Hook Video  2,,,-----,-----,-----,,,
2026-12-12,Saturday,Reel,AI Hook Video 3,,,-----,-----,-----,,,
2026-12-13,Sunday,—,,,,-----,-----,-----,,,
2026-12-14,Monday,Reel,Trailer ,,,Done ,Done ,-----,,,
2026-12-15,Tuesday,Reel,Bali,,,Done ,Done ,-----,,,
2026-12-16,Wednesday,—,—,—,,-----,-----,,,,
2026-12-17,Thursday,Reel,EP 2 couple,,,Done ,Done ,,,,
2026-12-18,Friday,Carousel,,,,,,,,,
2026-12-19,Saturday,Reel,EP 3 with group,,,Done ,Done ,-----,Done ,,
2026-12-20,Sunday,—,—,—,—,,,,,,
`;

const NOT_FAR_CSV = `
Date,Day,Format,Content Title,Scripts / Creative Direction,Reference ,Shoot,Clips uploaded,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-12-01,Tuesday,-,-,-,-,,,,,,
2026-12-02,Wednesday,-,-,-,-,,,,,,
2026-12-03,Thursday,-,-,-,-,,,,,,
2026-12-04,Friday,-,-,-,-,,,,,,
2026-12-05,Saturday,Carousel ,Elle Gourment,ELLE Gourment ,https://ellegourmet.in/food/not-far-how-a-batch-of-broken-cookies-became-bandras-most-talked-about-dessert-12861678,,,Done ,Done ,Posted ,
2026-12-06,Sunday,-,,,,,,,,,
2026-12-07,Monday,Reel,Alfiya,Alfiya youtube cut short video,https://youtu.be/nsG-hEFGkcs,Done ,Done ,,Done ,Posted ,
2026-12-08,Tuesday,-,-,-,-,,,,,,
2026-12-09,Wednesday,-,-,-,-,,,,,,
2026-12-10,Thursday,Carousel ,Year Wrapped update,Just like spotify wrap,https://www.instagram.com/p/DgfJsV2CH8S/?img_index=6&gwpx=MXYwZHlod2QyZTgzcQ==,,,,,,
2026-12-11,Friday,Reel,Menu & products,,,,,,,,
2026-12-12,Saturday,,,,,,,,,,
2026-12-13,Sunday,Reel,Kidnap Reel,,,,,,,,
2026-12-14,Monday,,,,,,,,,,
2026-12-15,Tuesday,Reel,Jim Jam Brookie,,,,,,,,
2026-12-16,Wednesday,,,,,,,,,,
2026-12-17,Thursday,Reel,Palate Cleanser,,,,,,,,
2026-12-18,Friday,,,,,,,,,,
2026-12-19,Saturday,Reel,Pink Lemonade,,,,,,,,
2026-12-20,Sunday,,,,,,,,,,
2026-12-21,Monday ,Reel,No Sleep Tonight,,,,,,,,
2026-12-22,Tuesday,,,,,,,,,,
2026-12-23,Wednesday,Reel,Peach Aerocano Coffee ,,,,,,,,
2026-12-24,Thursday ,,,,,,,,,,
2026-12-25,Friday,Reel ,Jash Reel,,,,,,,,
2026-12-26,Saturday,,,,,,,,,,
2026-12-27,Sunday,,,,,,,,,,
2026-12-28,Monday,,,,,,,,,,
2026-12-29,Tuesday,,,,,,,,,,
2026-12-30,Wednesday,,,,,,,,,,
2026-12-31,Thursday,,,,,,,,,,
,,,,,,,,,,,
Shoot Date,Days,Format,Content Title,Script/ description,,,,,,,
09.12.2026,Wednesday,Reel,Menu & products ,,,,,,,,
,,,No sleep tonight,,,,,,,,
,,,Pink Lemonade,,,,,,,,
,,,Jim Jam Brookie,,,,,,,,
,,,Palate Cleanser,,,,,,,,
,,,Kidnap Reel,,,,,,,,
,,,Peach Aerocano Coffee ,,,,,,,,
`;

const ALAYN_CSV = `
Date,Day,Format,Content Title,Scripts / Creative Direction,Reference ,Shoot,Clips uploaded,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-11-16,Monday,Carousel,The AI Operating system for Modern Business ,"Your team, every location in one view ,Less waste, more control",,-----,-----,Done ,Done ,Posted ,
2026-11-17,Tuesday,Reel,Inventory Management Reel,Video 2 Inventory Management  (1).pdf,https://www.instagram.com/reel/Df2Cqi_BK0F/?avpt=cWNvMjB3aGt3M3hj,Done ,Done ,-----,Done ,Posted ,
2026-11-18,Wednesday,—,—,—,,-----,-----,-----,-----,-----,
2026-11-19,Thursday,Carousel,Total Restaurant Control ,never run out of stock; Dont just run your business grow ,,-----,-----,Done ,Done ,Posted ,
2026-11-20,Friday,Reel ,Motion Graphic Reel,Reference reel ,https://www.instagram.com/reel/DaPstvnxLS6/?cnvx=MWJxbjF2aWRvd3NoZw==,Done ,Done ,-----,Done ,Posted ,
2026-11-21,Saturday,Reel,Engagement Reel (Boss is this okay) on trial ,only reference reel ,https://www.instagram.com/reel/DfKWkNhImWc/?jplx=MXd3ZzB1Z3dyZGk0Zg%3D%3D,Done ,Done ,-----,Done ,Posted ,
2026-11-22,Sunday,—,— (Above reel shared to everyone ),—,,-----,-----,-----,-----,-----------,
2026-11-23,Monday,Carousel,Why Manual Orders Slow You Down,Carousel: paper chit problems and digital order benefits.,,-----,-----,Done ,-----,,
2026-11-24,Tuesday,Reel,Reel with Model (Restaurant owners work till 1 am),Video with Model  (1).pdf,https://www.instagram.com/p/DfZfE69Movt/?knvt=MThjeXkzYWxwZzg4MQ%3D%3D,Done ,Done ,-----,Done ,Posted ,
2026-11-25,Wednesday,—,—,—,—,-----,-----,-----,-----,-----------,
2026-11-26,Thursday,Carousel,Mulitple outlet inventory ,stocks over multiple outlet ,,-----,-----,Done ,-----,Posted ,
2026-11-27,Friday,—,—,—,,-----,-----,-----,-----,-----------,
2026-11-28,Saturday,Reel,Testimonial with Abs Corner ,,,Done ,Done ,-----,Done ,Posted ,
2026-11-29,Sunday,—,—,—,—,-----,-----,-----,-----,-----------,
2026-11-30,Monday,Carousel,Workforce + Outlets: Better Together,Carousel combining staffing and location management.,,-----,-----,Done ,-----,Posted ,
2026-12-01,Tuesday,Reel,ABBs corner funny reel,Where is social media manager ,,Done ,Done ,-----,Done ,Posted ,
2026-12-02,Wednesday,Reel,My son built it with AI,,https://www.instagram.com/reel/De8bZ3BB2JR/?jplx=ZG0xeWl2NXc5ejQy,Done ,Done ,-----,Done ,Posted ,
2026-12-03,Thursday,—,—,My son built it with AI for free.docx.pdf,—,-----,-----,-----,-----,-----------,
2026-12-04,Friday,Carousel,Rest had a brain ,"Carousel on stock alerts, expiry tracking and wastage insights.",,-----,-----,,-----,Posted ,
2026-12-05,Saturday,Reel, Sell me this men (with model),Sell me this pen model video 2 .pdf,,Done ,Done ,-----,Done ,Posted ,
2026-12-06,Sunday,—,—,—,—,-----,-----,-----,-----,-----------,
2026-12-07,Monday,Carousel,Is your Restaurant running you ,Too many tasks too little time ,,-----,-----,Done ,-----,Posted ,
2026-12-08,Tuesday,Reel,Testimonial ,gully bites,,Done ,Done ,-----,Done ,Posted ,
2026-12-09,Wednesday,—,—,—,—,-----,-----,-----,-----,-----------,
2026-12-10,Thursday,Reel,Small Business Concern,small business concern.pdf,https://www.instagram.com/reel/DetOYMsJYRK/?avpt=M2pwcGdsbWQ2eWJy,Done ,Done ,-----,Done ,Posted ,
2026-12-11,Friday,Carousel,"From Order to Kitchen, Instantly",Carousel explaining POS and kitchen display workflow.,,Pending,-----,,,,
2026-12-12,Saturday,Reel,Two cafe comparision,Two cafés on the same street(Alayn) (MODEL).pdf,,Done ,Done ,-----,Done ,Posted ,
2026-12-13,Sunday,—,—, ,—,-----,-----,-----,-----,-----------,
2026-12-14,Monday,Carousel,Make Better Decisions With Analytics,Carousel about revenue trends and outlet comparison.,,Pending,,,,,
2026-12-15,Tuesday,Reel,Three most asked questions ,,No Reference,Done ,Done ,,,,
2026-12-16,Wednesday,—,—,—,—,-----,-----,-----,-----,-----------,
2026-12-17,Thursday,Reel,Fun Reel with Client 1,Fun Reel with Client ,,Done ,Done ,,,,
2026-12-18,Friday,Carousel,2026: Build a Smarter Restaurant,Carousel recapping operational benefits and next steps.,,Pending,,,,,
2026-12-19,Saturday,Reel,Fun Reel with Client 2,Fun Reel with Client ,—,Done ,Done ,,,,
2026-12-20,Sunday,—,—,—,—,-----,-----,-----,-----,-----------,
,,,,,,,,,,,
,,,Confusion between waiter and chef for dishes ,Video 2 _ Confusion.pdf,https://www.instagram.com/reel/DbFc4mFCEgD/?avpt=MXhidGRzbnYxNjBncw==,,,,,,
,,,Someone else guesses the no of your rest,some  one else guesses .pdf,,,,,,,
`;

const HAYATI_CSV = `
Date,Day,Format,Content Title,Scripts / Creative Direction,Reference ,Shoot,Clips uploaded,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-11-21,Saturday,—,,,,-----,-----,-----,-----,-----------
2026-11-22,Sunday,Reel,Game reel Crash the can,,,Done ,Done ,-----,Done ,Posted 
2026-11-23,Monday,Reel ,Trial reel 4games ,,,Done ,Done ,-----,Done ,Posted 
2026-11-24,Tuesday,Reel,Games reel Bomb ,,,Done ,Done ,-----,Done ,Posted 
2026-11-25,Wednesday,—,,,,-----,-----,-----,-----,-----------
2026-11-26,Thursday,Reel,Besharam frnd ,,,Done ,Done ,-----,Done ,Posted  
2026-11-27,Friday,Carousel,Zero sugar,,,-----,-----,Done ,-----,Posted 
2026-11-28,Saturday,Reel,Roll the can reel (trial) ,,,Done ,Done ,-----,Done ,Posted ,Deleted only 200 views will 
2026-11-29,Sunday,—,,,,-----,-----,-----,-----,-----------
2026-11-30,Monday,Reel,Exhibition reel ,,,Done ,Done ,-----,Done ,Posted 
2026-12-01,Tuesday,Reel,GTA REEl,,,Done ,Done ,-----,Done ,Posted 
2026-12-02,Wednesday,Reel,Exhibition reel ,,,Done ,Done ,-----,Done ,Posted 
2026-12-03,Thursday,—,—,,,-----,-----,-----,-----,-----------
2026-12-04,Friday,Carousel,Who said great- tasting soda needs added sugar ,,,-----,-----,Done ,-----,Posted 
2026-12-05,Saturday,Reel,Roll the can,,,Done ,Done ,-----,Done ,Posted 
2026-12-06,Sunday,—,—,,,-----,-----,-----,-----,-----------
2026-12-07,Monday,Carousel,HOPP Personality ,,,-----,-----,Done ,-----,Posted 
2026-12-08,Tuesday,Reel,Game Reel 1 ,,,Done ,Done ,-----,Done ,Posted 
2026-12-09,Wednesday,Reel ,Game Reel 2 (Trial),,,Done ,Done ,-----,Done ,Posted 
2026-12-10,Thursday,Reel,Game Reel 2 (Normal),,,Done ,Done ,-----,Done ,Posted 
2026-12-11,Friday,Carousel,,,,-----,-----,Pending,-----,
2026-12-12,Saturday,Reel,,,,Done ,Done ,-----,,
2026-12-13,Sunday,—,—,,,-----,-----,-----,-----,-----------
2026-12-14,Monday,Carousel,,,,-----,-----,Pending,-----,
2026-12-15,Tuesday,Reel,,,,Done ,Done ,-----,,
2026-12-16,Wednesday,—,—,,,-----,-----,-----,-----,-----------
2026-12-17,Thursday,Reel,,,,Done ,Done ,-----,,
2026-12-18,Friday,Carousel,,,,-----,-----,Pending,-----,
2026-12-19,Saturday,Reel,,,,Done ,Done ,-----,,
2026-12-20,Sunday,—,—,,,-----,-----,-----,-----,-----------
`;

const KABO_CSV = `
Date,Day,Format,Content Title,Scripts / Creative Direction,Reference ,Shoot,Clips uploaded,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-12-01,Tuesday,Reel ,From Cart to Cafe Part 1,"Storytelling video: Kabo Grill started with 2 food carts, one in Kandivali and one in Vile Parle. Now it is growing into its very first outlet / café.",,Done ,Done ,-----,Done ,Posted ,
2026-12-02,Wednesday,Reel ,From Cart to Cafe Part 2,,,Done ,Done ,-----,Done ,Posted ,
2026-12-03,Thursday,Reel ,Invite video,We are opening a cafe! Inviting all influencers to experience Kabo Grill. Interested creators: comment on the video or DM us. Kabo will select the accounts to be hosted.,,Done ,Done ,-----,Done ,Posted ,
2026-12-04,Friday,—,,,,-----,-----,-----,-----,-----------,
2026-12-05,Saturday,Reel ,Who is the Chef?,"Introduction to the man behind Kabo Grill.A famous, well-known chef in India and what he brings to Kabo.",,Done ,Done ,-----,Done ,Posted ,
2026-12-06,Sunday,—,—,—,,-----,-----,-----,-----,-----------,
2026-12-07,Monday,—,—,—,,-----,-----,-----,-----,-----------,
2026-12-08,Tuesday,Reel,Opening cafe Reel,,,Done ,Done ,-----,Done ,Posted ,
2026-12-09,Wednesday,Reel,His journey From the US to India,Worked in cafés and restaurants in the US.,,Done ,Done ,-----,Done ,Posted ,
2026-12-10,Thursday,Reel,PRODUCT SHOOT ,,,Done ,Done ,-----,,,
2026-12-11,Friday,REEL,PRODUCT SHOOT REEL 2 ,,,Done ,Done ,,,,
2026-12-12,Saturday,Reel,Testimonial 1,,,Done ,Done ,,,,
2026-12-13,Sunday,—,,,,,,,,,
2026-12-14,Monday,Carousel,CLOUD COFFEE ,,,,,,,,
2026-12-15,Tuesday,Reel,CHEF EXPLAINING THE DISH  ,,,Done ,Done ,,,,
2026-12-16,Wednesday,—,—,—,,-----,-----,,,,
2026-12-17,Thursday,Reel,Force behind Kabo,,,Done ,Done ,,,,
2026-12-18,Friday,Carousel,,,,,,,,,
2026-12-19,Saturday,Reel,Testimonial 2,,,Done ,Done ,,,,
2026-12-20,Sunday,—,—,—,,-----,-----,,,,
`;

const WULFOX_CSV = `
Date,Day,Format,Content Title,Scripts / Creative Direction,Reference ,Shoot,Clips uploaded,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-12-09,Wednesday,,,,,,,,,,
2026-12-10,Thursday,Reel,,,,,,,,,
2026-12-11,Friday,Carousel,,,,,,,,,
2026-12-12,Saturday,Reel,,,,,,,,,
2026-12-13,Sunday,—,,,,,,,,,
2026-12-14,Monday,Carousel,,,,,,,,,
2026-12-15,Tuesday,Reel,,,,,,,,,
2026-12-16,Wednesday,—,,,,,,,,,
2026-12-17,Thursday,Reel,,,,,,,,,
2026-12-18,Friday,Carousel,,,,,,,,,
2026-12-19,Saturday,Reel,,,,,,,,,
2026-12-20,Sunday,—,,,,,,,,,
`;

const MAD_O_MEDIA_CSV = `
Date ,Day ,Content Type ,Content Ideas/ Hook,Content Ideas/ Hook 2,Drive Link for Script ,Script Status,Drive Link for Video ,Reel /Carousel Status ,Notes/Feedbacks
31/8/2026,MONDAY,Statics,Don't just make noise,,,Approved,https://drive.google.com/file/d/1cVdiAI9hmCkrdnYOROSrPjZ8RvxnQ6Pe/view?usp=drive_link,Posted,
2026-01-09, ,Statics,Elevate your brand to the next level,,,Approved,https://drive.google.com/file/d/1Xt-R4BL4G1EY7H6fPeijRaHugHaMa6bP/view?usp=drive_link,Posted,
2026-02-09,WEDNESDAY,Statics,Data Drives,,,Approved,https://drive.google.com/file/d/1pPJfMAVohGB5Oa3cXV0Kfpnr1UxvtiWk/view?usp=drive_link,Posted,
2026-04-09,FRIDAY,Statics,Marketing turns Brand conver Talk,,,Approved,https://drive.google.com/file/d/1htmDfdzn46_XWxM1gtd_JuMxXgpuEORi/view?usp=drive_link,Posted,
2026-04-09,FRIDAY,Reel ,Dahi handi,,,Approved,https://drive.google.com/file/d/1te48BmBg2LriQxCp-hrL0vg-6lC00AYX/view?usp=drive_link,Posted,
2026-05-09,SATURDAY,Statics,Every brand has a story ,,,Approved,https://drive.google.com/file/d/1Rpl_qLkZkl5VwSBFjgYqyX-dpzU1DIQc/view?usp=drive_link,Posted,
2026-06-09,SUNDAY,,,,,,,,
2026-07-09,MONDAY,Reel ,Startup(education) Mujeeb ,,,Approved,https://drive.google.com/file/d/1K7kSYFklDDRHftDqjAQcbe4GU_BjGLhJ/view?usp=drive_link,Posted,
2026-08-09,TUESDAY ,Statics,bhai post daal di viral kar do ,,,Approved,https://drive.google.com/file/d/1fza69ibxoFPbTBBpxoggKfBs3xoWsTs8/view?usp=drive_link,Posted,
2026-09-09,WEDNESDAY,Reel ,RAHIL and fazal,,,Approved,https://drive.google.com/file/d/1vMAwclZmCwesT7Bg9H54D5CfDfktLeLt/view?usp=drive_link,Posted,
2026-10-09,THURSDAY,Statics,10 K likes 0 sale,,,Approved,https://drive.google.com/file/d/1oTWHSWVckF602lLrOd3qWCiiHGfc2p3K/view?usp=drive_link,Posted,
2026-11-09,FRIDAY,Trail reek ,Boss thing (mujeeb-Ziyan),,,Approved,https://drive.google.com/file/d/1VRkL-5741ZQv-ETW_j3GC89WqYv1bsht/view?usp=drive_link,Posted,
2026-12-09,SATURDAY,Reel ,Boss thing (mujeeb-Ziyan),,,Approved,https://drive.google.com/file/d/1VRkL-5741ZQv-ETW_j3GC89WqYv1bsht/view?usp=drive_link,Posted,
13/9/2026,SUNDAY,None,,,,,,,
14/9/2026,MONDAY,Story,Ganesh Chaturthi,,,Approved,https://drive.google.com/file/d/1Isz_iWI7t-uH4dElUsTKmh6fmWGUkytm/view?usp=drive_link,Posted,
15/9/2026,TUESDAY,Trail reek ,When Customer say,,,Approved,https://drive.google.com/file/d/18oMcxV3-Z9bGKjPVjZF3nLoTDeF1epKf/view?usp=drive_link,Posted,
16/9/2026,WEDNESDAY,Reel ,When Customer say,,,Approved,https://drive.google.com/file/d/18oMcxV3-Z9bGKjPVjZF3nLoTDeF1epKf/view?usp=drive_link,Posted,Trail reel Share to everyone
17/9/2026,THURSDAY,None,,,,,,,
18/9/2026,FRIDAY,None,,,,,,,
19/9/2026,SATURDAY,Trail reek ,That one genZ ( Ziyan),,,Approved,https://drive.google.com/file/d/124bB2R0QqTsnHZ5awYil3X6TTJM8ke4s/view?usp=drive_link,Posted,
20/9/2026,SUNDAY,Reel ,That one genZ ( Ziyan),,,Approved,https://drive.google.com/file/d/124bB2R0QqTsnHZ5awYil3X6TTJM8ke4s/view?usp=drive_link,Posted,Trail reel Share to everyone
21/9/2026,MONDAY,Trail reek ,genz Wont Work ,,,Approved,https://drive.google.com/file/d/1Jp2vBwlWKWlXomnWlKDn0t1L1ALGIKY3/view?usp=drive_link,Posted,
22/9/2026,TUESDAY,Statics,Same crowd diff impact(umbrella),,,Approved,https://drive.google.com/file/d/1kuWHjR9nYxC_iQDGQd4PxPkGY3aHCKJp/view?usp=drive_link,Posted,
23/9/2026,WEDNESDAY,Trail reek ,Whos not needed ,,,Approved,https://drive.google.com/file/d/1HOJQPiBn25TAJ23JlOR5fNfHJJ-SlFzh/view?usp=drive_link,Posted,
24/9/2026,TURSDAY,None,,,,,,,
25/9/2026,FRIDAY,Reel ,Whos not needed ,,,Approved,https://drive.google.com/file/d/1HOJQPiBn25TAJ23JlOR5fNfHJJ-SlFzh/view?usp=drive_link,Posted,trail reel as share to everyone 
26/9/2026,SATURDAY,None,,,,,,,
27/9/2026,SUNDAY,None,,,,,,,
28/9/2026,MONDAY,Statics,net ,,,Approved,https://drive.google.com/file/d/1v6QiePssNS4Q2iYxGhYLDHnPyLy-jc4K/view?usp=drive_link,Posted,
29/9/2026,TUESDAY,Trail reek ,pen goes in we work,,,Approved,https://drive.google.com/file/d/1HDQsAPDa5D6ANnRb33JL33gz9ITklo1Z/view?usp=drive_link,Posted,
30/9/2026,WEDNESDAY,Reel ,pen goes in we work,,,Approved,https://drive.google.com/file/d/1HDQsAPDa5D6ANnRb33JL33gz9ITklo1Z/view?usp=drive_link,Posted,trail reel shares to everyone
2026-01-10,THURSDAY,Trail reek ,telling a okes until boss laughs,,,Approved,https://drive.google.com/file/d/1u8SdwaAZKnC7Px7NUHlbpUqGxME6KusG/view?usp=drive_link,Posted,
2026-10-01,THURSDAY,Trail reek ,Bapuu funyy 3 t reall ,,,Approved,https://drive.google.com/file/d/1wCqsZCCyKDmpuHTJzigCik57sswLLe5n/view?usp=drive_link,Posted,post diifrent caption with 3 trail 
2026-10-02,FRIDAY,Story,2 October Ghandi Jayanti ,,,Approved,https://drive.google.com/file/d/19NrTt_64OfsFKq_qvdKKS0OtoK4ce2s6/view?usp=drive_link,Posted,
2026-10-03,SATURDAY,Reel ,Bapuu funyy 3 trail reall ,,,Approved,https://drive.google.com/file/d/1wCqsZCCyKDmpuHTJzigCik57sswLLe5n/view?usp=drive_link,Posted,trail reel shares to everyone
2026-10-04,SUNDAY,None,,,,,,,
2026-10-05,MONDAY,,,,,,,,
2026-10-06,TUESDAY,,,,,,,,
2026-10-07,WEDNESDAY,,,,,,,,
2026-10-08,THURSDAY,None,,,,,,,
2026-10-09,FRIDAY,Reel ,collab hayati ,,,Approved,https://drive.google.com/file/d/1FoM0mxh4HQGuVOj4J5c4IS78arJMyH1B/view?usp=drive_link,Posted,
2026-10-10,SATURDAY,,,,,,,,
2026-10-11,SUNDAY,,,,,,,,
2026-10-12,MONDAY,,,,,,,,
2026-10-13,TUESDAY,Reel ,collab hayati,,,Approved,,Posted,
2026-10-14,WEDNESDAY,Trail reek ,who is manageing ur meadia ,,,Approved,https://drive.google.com/file/d/1CjreZ8Ijflexe2GTsoxg74X9vgk8HmN7/view?usp=drive_link,Posted,2 trail reel with diffrent Caption 
2026-10-15,THURSDAY,Trail reel,too many referance ,,,Approved,https://drive.google.com/file/d/1_WytoqoX19zM6uy9E8ht5UfbSXcqpTog/view?usp=drive_link,Posted,
2026-10-16,FRIDAY,Trail reel,reel in meeting ,,,Approved,https://drive.google.com/file/d/1NZJTTuvlTlgQkfkxzSF2pNnqJfLQPbT7/view?usp=drive_link,Posted,
2026-10-17,SATURDAY,Trail reel,Last minute task ,,,Approved,https://drive.google.com/file/d/1H5YSOtIvzSjXklXNcPGtuWDEYjLMTReo/view?usp=drive_link,Posted,
2026-10-18,SUNDAY,None,,,,,,,
2026-10-19,MONDAY,Trail reel,Fazal become editor,,,Approved,https://drive.google.com/file/d/1f6_qC1uPN86O9EBB1VLubXu68AlGigD6/view?usp=drive_link,Posted,
2026-10-20,TUESDAY,Story,Dussehra ,,,Approved,https://drive.google.com/file/d/1JY90uEJjVe5lxois34CcA8iEdVQz2gN1/view?usp=drive_link,Posted,
2026-10-21,WEDNESDAY,Statics,create content,,,Approved,https://drive.google.com/file/d/1HWVAFpqHmkQDBp80a4YvV9YIVXQng_Lk/view?usp=drive_link,Posted,
2026-10-22,THURSDAY,Trail reel,"this gives like,shares, saves",,,Approved,https://drive.google.com/file/d/1jzaKzqj8nbsC3pXiIQ01CtkkFKjKg6iK/view?usp=drive_link,Posted,
2026-10-23,FRIDAY,,,,,,,,
2026-10-24,SATURDAY,,,,,,,,
2026-10-25,SUNDAY,,,,,,,,
2026-10-26,MONDAY,,,,,,,,
2026-10-27,TUESDAY,Trail reel,Diwali bonus list mai naam nhi h ,,,Approved,https://drive.google.com/file/d/146-51UO5lTspk2ucYKGD18h7owI-2o3O/view?usp=drive_link,Posted,
2026-10-28,WEDNESDAY,Trail reel,office waalo ne adopt kar liys h ,,,Approved,https://drive.google.com/file/d/1By0HL_V4eSe53ix5mShp9X0aBeN68-i5/view?usp=drive_link,Posted,
2026-10-29,THURSDAY,Reel ,,,,,,,
2026-10-30,FRIDAY,,,,,,,,
2026-10-31,SATURDAY,Trail reel,Dilbar,,,Approved,https://drive.google.com/file/d/1zKglSS3j_IrWeNtaK8ik1gFfnxMtaI_8/view?usp=drive_link,Posted,
2026-11-01,SUNDAY,None,,,,,,,
2026-11-02,MONDAY,Reel ,Diwali gift nhi diya ,,,Approved,https://drive.google.com/file/d/1rB0lBR0yLJatn1QpOx5qEzWxh5Uu67re/view?usp=drive_link,Posted,
2026-11-03,TUESDAY,Reel ,Dilbar(Ziyan),,,Approved,https://drive.google.com/file/d/1zKglSS3j_IrWeNtaK8ik1gFfnxMtaI_8/view?usp=drive_link,Posted,
2026-11-04,WEDNESDAY,Reel ,10K Not far ,,,Approved,https://drive.google.com/file/d/1PVaJkzHUAF0sCp7ruhMxoHNdPKz0rqhP/view?usp=drive_link,Posted,
2026-11-05,THURSDAY,Reel ,When u hired us(Rahil),,,Approved,https://drive.google.com/file/d/1bGzaHr8WuCDHdVYuavCI-xFVju_AMTw7/view?usp=drive_link,Posted,
2026-11-05,THURSDAY,Trail reel,"dance IMujeeb, Ziyan, Fazal)",,,Approved,https://drive.google.com/file/d/1RFORt2OfANSBCag4r8Lv1Zz9RnoCTWDi/view?usp=drive_link,Posted,
2026-11-06,FriDAY,Reel ,"dance IMujeeb, Ziyan, Fazal)",,,Approved,https://drive.google.com/file/d/1RFORt2OfANSBCag4r8Lv1Zz9RnoCTWDi/view?usp=drive_link,Posted,
2026-11-07,SATURDAY,Trail reel,main teri ,,,Approved,https://drive.google.com/file/d/1YQVTPFamIA9pH7kHGxuUrM-7zGXYXH5F/view?usp=drive_link,Posted,
2026-11-08,SUNDAY,Reel ,Diwali in office ,,,Approved,https://drive.google.com/file/d/1ek-4huMlC94T4b01pU3sSW2xOh3OOyY2/view?usp=drive_link,Posted,
2026-11-09,MONDAY,None,,,,,,,
2026-11-10,TUESDAY,Trail reel,In the night ,,,Approved,https://drive.google.com/file/d/18GpMPgAuy5On5O-APOWXGWoTY8iQgfle/view?usp=drive_link,Posted,
2026-11-11,WEDNESDAY,Reel ,kaam karne ka man ,,,Approved,https://drive.google.com/file/d/1zGoZpjZc9CIhXUSjLYEgWVqtY4VdPILA/view?usp=drive_link,Posted,
2026-11-12,THURSDAY,Reel ,power if editing ,,,Approved,https://drive.google.com/file/d/13FF6y3V6Kr56uAmYLuzAgcJzuKwYQ1wf/view?usp=drive_link,Posted,
2026-11-13,FRIDAY,Reel ,fav senior,,,Approved,https://drive.google.com/file/d/1F54dA5w5GZ4vyebae0zXSduPcwd-E4yJ/view?usp=drive_link,Posted,
2026-11-14,SATURDAY,Reel ,Coprate uno reverse ,,,Approved,https://drive.google.com/file/d/1cXy5HpzeyHLwNA0YHKQb5FFG4pPdNybV/view?usp=drive_link,Posted,
2026-11-15,SUNDAY,None,,,,,,,
2026-11-16,MONDAY,Trail reel,That One Emplye (TMOC),,,Approved,https://drive.google.com/file/d/1aiA9ne3FkSpz_aOV5t2J32jgJ4oMyPNs/view?usp=drive_link,Posted,
,,,,,,,,,
2026-12-07,MONDAY,Reel ,Mad Talks on Not Far,,,Approved,https://drive.google.com/file/d/1qCpvRzZN5aBg3PTqM2GsurzFvis4iFoh/view?usp=drive_link,Posted,
2026-12-08,TUESDAY,Carousel ,What we do (3 page),,,Approved,https://drive.google.com/drive/folders/1rhQ4id7eFtY1WHd0leCd_g5cIEO6y6GW?usp=drive_link,Posted,
2026-12-09,WEDNESDAY,Reel ,TESTIMONIAL AT NOT FAR - MADOMEDIA ,,,Approved,https://drive.google.com/file/d/1WdbzouwJbg4Kf33HtdqysAhfmEMV4QBZ/view?usp=drive_link,Posted,
2026-12-10,THURSDAY,Carousel ,What we do (4 page),,,Approved,https://drive.google.com/drive/folders/1rhQ4id7eFtY1WHd0leCd_g5cIEO6y6GW?usp=drive_link,Posted,
2026-12-11,FRIDAY,Reel ,Web Rahil,,,Approved,,Posted,
2026-12-12,SATURDAY,Reel ,Ek Brand Viral kese hota hai  MadoMedia ,,,Approved,https://drive.google.com/file/d/10jAZfdC-lhoFGiplgmc2GWU8bL4iHYh0/view?usp=drive_link,Posted,
2026-12-13,SUNDAY,None,,,,,,,
2026-12-14,MONDAY,,,,,,https://drive.google.com/file/d/1qR0QtymUs6ln4jheNUcOSkChzN6c71xS/view?usp=drive_link,,
2026-12-15,TUESDAY,,,,,,,,
2026-12-16,WEDNESDAY,,,,,,,,
2026-12-17,THURSDAY,,,,,,,,
2026-12-18,FRIDAY,,,,,,,,
2026-12-19,SATURDAY,,,,,,,,
2026-12-20,SUNDAY,,,,,,,,
2026-12-21,MONDAY,,,,,,,,
2026-12-22,TUESDAY,,,,,,,,
`;

const INDEED_MORTGAGE_CSV = `
Date,Day,Format,Content Title,Carousel Edit ,Edit ,Scheduled ,Notes 
2026-12-14,Monday,Reel,Imagine Owning Your Dream Home in Dubai,,,,
2026-12-15,Tuesday,—,—,-----,-----,-----,
2026-12-16,Wednesday,Static Creative,Your Dream Home Starts With the Right Mortgage+C4:C8,,,,
2026-12-17,Thursday,—,—,-----,-----,-----,
2026-12-18,Friday,Reel,Rent vs Buy: What's Right for You?,,,,
2026-12-19,Saturday,—,—,-----,-----,-----,
2026-12-20,Sunday,Static Creative,5 Things to Know Before Applying for a Mortgage,,,,
2026-12-21,Monday,Reel,How Does the Mortgage Process Work?,,,,
2026-12-22,Tuesday,—,—,-----,-----,-----,
2026-12-23,Wednesday,Static Creative,Meet Indeed Mortgage Broker,,,,
2026-12-24,Thursday,—,—,-----,-----,-----,
2026-12-25,Friday,Reel,Could Refinancing Help You Review Your Mortgage?,,,,
2026-12-26,Saturday,—,—,-----,-----,-----,
2026-12-27,Sunday,Static Creative,Salaried vs Self-Employed: Mortgage Eligibility,,,,
2026-12-28,Monday,Reel,3 Mortgage Mistakes First-Time Buyers Should Avoid,,,,
2026-12-29,Tuesday,—,—,-----,-----,-----,
2026-12-30,Wednesday,Static Creative,Home Purchase Mortgage vs Property Refinancing,,,,
2026-12-31,Thursday,—,—,-----,-----,-----,
2027-01-01,Friday,Reel,"Your Mortgage Journey, Simplified",,,,
2027-01-02,Saturday,—,—,-----,-----,-----,
2027-01-03,Sunday,Static Creative,More Than Just Mortgages,,,,
2027-01-04,Monday,Reel,Buying Your First Property in the UAE?,,,,
2027-01-05,Tuesday,—,—,-----,-----,-----,
2027-01-06,Wednesday,Static Creative,Why Choose Indeed Mortgage Broker?,,,,
2027-01-07,Thursday,—,—,-----,-----,-----,
2027-01-08,Friday,Reel,From Property Dreams to Reality,,,,
2027-01-09,Saturday,—,—,-----,-----,-----,
2027-01-10,Sunday,Static Creative,One Financial Partner. Multiple Solutions.,,,,
2027-01-11,Monday,Reel,3 Reasons Clients Keep Coming Back ,,,,
2027-01-12,Tuesday,—,—,-----,-----,-----,
2027-01-13,Wednesday,Static Creative,"Signage & Graphics Solutions: Types, Materials and Use Cases",,,,
2027-01-14,Thursday,—,—,-----,-----,-----,
`;

const PENDING_EDITS_CSV = `
Client,Content Title,Edit Status
Alyan,Three most asked questions,Pending
Alyan,,-----
Alyan,,-----
Alyan,,-----
Kaboo,Fun Reel how many days,Discart
Kaboo,PRODUCT SHOOT REEL 2,Done
Waycay,Strategy Plan Trip Vietnam 2,Pending
Waycay,CarryMinati Bali,In progress
Hayati,Blow the ball,Done
Hayati,Pattern (Hand),Pending
Hayati,Ballon and Arrange uponean Cup,Done
Hayati,Put the ball in glass(Ping Pong),Done
Hayati,Balloon and Arrange Cup challenge,Done
Hayati,Hayatinproduct shoot,Pending
Notfar,,
WULFOX,Intro Video,Done
Iyaan,Iyaan uk Vlog 1,Done
Iyaan,Iyaan uk Vlog 2,Done
Iyaan,,-----
`;

const SCHEDULE_COL_WIDTHS: Record<string, number> = {
  A: 112,
  B: 108,
  C: 132,
  D: 260,
  E: 270,
  F: 230,
  G: 118,
  H: 132,
  I: 132,
  J: 118,
  K: 124,
  L: 220,
};

const SCHEDULE_DROPDOWNS: Record<string, ColumnDropdownConfig> = {
  C: { options: FORMAT_OPTIONS, allowCustom: true },
  G: { options: WORKFLOW_STATUS_OPTIONS, allowCustom: true },
  H: { options: WORKFLOW_STATUS_OPTIONS, allowCustom: true },
  I: { options: WORKFLOW_STATUS_OPTIONS, allowCustom: true },
  J: { options: WORKFLOW_STATUS_OPTIONS, allowCustom: true },
  K: { options: SCHEDULED_STATUS_OPTIONS, allowCustom: true },
};

export function buildMasterRecordsWorkbook(): SeedWorkbookData {
  return {
    seedVersion: MASTER_SEED_VERSION,
    activeTab: 'tab_waycay',
    tabs: [
      buildTabFromCsv({
        id: 'tab_waycay',
        name: 'WayCay • Nov-Dec',
        color: '#10b981',
        csv: WAYCAY_CSV,
        colWidths: SCHEDULE_COL_WIDTHS,
        colDropdowns: SCHEDULE_DROPDOWNS,
        centerCols: ['A', 'B', 'C', 'G', 'H', 'I', 'J', 'K'],
      }),
      buildTabFromCsv({
        id: 'tab_not_far',
        name: 'Not Far • Dec',
        color: '#f59e0b',
        csv: NOT_FAR_CSV,
        colWidths: SCHEDULE_COL_WIDTHS,
        colDropdowns: SCHEDULE_DROPDOWNS,
        centerCols: ['A', 'B', 'C', 'G', 'H', 'I', 'J', 'K'],
        subHeaderRows: [34],
      }),
      buildTabFromCsv({
        id: 'tab_alayn',
        name: 'Alayn • Nov-Dec',
        color: '#3b82f6',
        csv: ALAYN_CSV,
        colWidths: SCHEDULE_COL_WIDTHS,
        colDropdowns: SCHEDULE_DROPDOWNS,
        centerCols: ['A', 'B', 'C', 'G', 'H', 'I', 'J', 'K'],
      }),
      buildTabFromCsv({
        id: 'tab_hayati',
        name: 'Hayati • Nov-Dec',
        color: '#ec4899',
        csv: HAYATI_CSV,
        colWidths: SCHEDULE_COL_WIDTHS,
        colDropdowns: SCHEDULE_DROPDOWNS,
        centerCols: ['A', 'B', 'C', 'G', 'H', 'I', 'J', 'K'],
      }),
      buildTabFromCsv({
        id: 'tab_kabo',
        name: 'Kabo Grill • Dec',
        color: '#ef4444',
        csv: KABO_CSV,
        colWidths: SCHEDULE_COL_WIDTHS,
        colDropdowns: SCHEDULE_DROPDOWNS,
        centerCols: ['A', 'B', 'C', 'G', 'H', 'I', 'J', 'K'],
      }),
      buildTabFromCsv({
        id: 'tab_wulfox',
        name: 'Wulfox • Dec',
        color: '#8b5cf6',
        csv: WULFOX_CSV,
        colWidths: SCHEDULE_COL_WIDTHS,
        colDropdowns: SCHEDULE_DROPDOWNS,
        centerCols: ['A', 'B', 'C', 'G', 'H', 'I', 'J', 'K'],
      }),
      buildTabFromCsv({
        id: 'tab_mad_o_media',
        name: 'Mad O Media',
        color: '#06b6d4',
        csv: MAD_O_MEDIA_CSV,
        colWidths: {
          A: 112,
          B: 112,
          C: 132,
          D: 260,
          E: 200,
          F: 230,
          G: 126,
          H: 250,
          I: 156,
          J: 240,
        },
        colDropdowns: {
          C: { options: FORMAT_OPTIONS, allowCustom: true },
          G: { options: SCRIPT_STATUS_OPTIONS, allowCustom: true },
          I: { options: SCHEDULED_STATUS_OPTIONS, allowCustom: true },
        },
        centerCols: ['A', 'B', 'C', 'G', 'I'],
      }),
      buildTabFromCsv({
        id: 'tab_indeed',
        name: 'Indeed Mortgage',
        color: '#14b8a6',
        csv: INDEED_MORTGAGE_CSV,
        colWidths: {
          A: 112,
          B: 112,
          C: 140,
          D: 320,
          E: 132,
          F: 118,
          G: 124,
          H: 220,
        },
        colDropdowns: {
          C: { options: FORMAT_OPTIONS, allowCustom: true },
          E: { options: WORKFLOW_STATUS_OPTIONS, allowCustom: true },
          F: { options: WORKFLOW_STATUS_OPTIONS, allowCustom: true },
          G: { options: SCHEDULED_STATUS_OPTIONS, allowCustom: true },
        },
        centerCols: ['A', 'B', 'C', 'E', 'F', 'G'],
      }),
      buildTabFromCsv({
        id: 'tab_pending_edits',
        name: 'Pending Edits',
        color: '#f97316',
        csv: PENDING_EDITS_CSV,
        colWidths: {
          A: 160,
          B: 320,
          C: 160,
          D: 240,
        },
        colDropdowns: {
          A: {
            options: [
              { label: 'Alyan', color: 'sky' },
              { label: 'Kaboo', color: 'rose' },
              { label: 'Waycay', color: 'emerald' },
              { label: 'Hayati', color: 'pink' },
              { label: 'Notfar', color: 'amber' },
              { label: 'WULFOX', color: 'violet' },
              { label: 'Iyaan', color: 'teal' },
            ],
            allowCustom: true,
          },
          C: { options: PENDING_EDIT_STATUS_OPTIONS, allowCustom: true },
        },
        centerCols: ['C'],
      }),
    ],
  };
}
