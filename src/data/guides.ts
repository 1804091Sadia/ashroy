import type { L10n } from '../engine/types.ts';
import type { IconName } from '../components/Icon.tsx';

const P = (en: string, bn: string): L10n => ({ en, bn });

export interface Hotline {
  num: string;
  name: L10n;
  desc: L10n;
  primary?: boolean;
}

export const HOTLINES: Hotline[] = [
  { num: '999', name: P('National Emergency Service', 'জাতীয় জরুরি সেবা'), desc: P('Police, fire service, ambulance — free, 24/7', 'পুলিশ, ফায়ার সার্ভিস, অ্যাম্বুলেন্স — বিনা খরচে, ২৪ ঘণ্টা'), primary: true },
  { num: '102', name: P('Fire Service & Civil Defence', 'ফায়ার সার্ভিস ও সিভিল ডিফেন্স'), desc: P('Fire, rescue, building collapse', 'আগুন, উদ্ধার, ভবন ধস') },
  { num: '1090', name: P('Disaster early warning (toll-free)', 'দুর্যোগের আগাম বার্তা (টোল-ফ্রি)'), desc: P('Recorded weather, cyclone, flood and landslide warnings', 'আবহাওয়া, ঘূর্ণিঝড়, বন্যা ও পাহাড়ধসের রেকর্ড করা সতর্কবার্তা') },
  { num: '16263', name: P('Health helpline (Shasthya Batayon)', 'স্বাস্থ্য বাতায়ন'), desc: P('Doctor’s advice by phone', 'ফোনে চিকিৎসকের পরামর্শ') },
  { num: '333', name: P('Government information & services', 'সরকারি তথ্য ও সেবা'), desc: P('Help and information from the government call centre', 'সরকারি কল সেন্টার থেকে তথ্য ও সহায়তা') },
];

export interface KitItem {
  id: string;
  label: L10n;
}

export const KIT: KitItem[] = [
  { id: 'water', label: P('Drinking water for 3 days (about 3 litres per person per day)', '৩ দিনের খাবার পানি (জনপ্রতি দিনে প্রায় ৩ লিটার)') },
  { id: 'food', label: P('Dry food: chira, muri, biscuits, molasses, dates', 'শুকনো খাবার: চিড়া, মুড়ি, বিস্কুট, গুড়, খেজুর') },
  { id: 'ors', label: P('ORS packets and water purification tablets', 'খাবার স্যালাইন ও পানি বিশুদ্ধকরণ ট্যাবলেট') },
  { id: 'meds', label: P('First-aid kit and regular medicines (1 week)', 'প্রাথমিক চিকিৎসার বাক্স ও নিয়মিত ওষুধ (১ সপ্তাহের)') },
  { id: 'light', label: P('Torch with spare batteries', 'টর্চলাইট ও বাড়তি ব্যাটারি') },
  { id: 'power', label: P('Charged power bank and phone charger', 'চার্জ দেওয়া পাওয়ার ব্যাংক ও ফোনের চার্জার') },
  { id: 'docs', label: P('NID, certificates, land papers in a waterproof bag', 'এনআইডি, সনদপত্র, জমির কাগজ পানিরোধী ব্যাগে') },
  { id: 'cash', label: P('Some cash in small notes', 'কিছু নগদ টাকা, খুচরা নোটে') },
  { id: 'radio', label: P('Battery radio for warnings', 'সতর্কবার্তা শোনার জন্য ব্যাটারির রেডিও') },
  { id: 'whistle', label: P('Whistle to call for help', 'সাহায্য চাওয়ার জন্য বাঁশি') },
  { id: 'clothes', label: P('Change of clothes, blanket, plastic sheet', 'বাড়তি কাপড়, কাঁথা/কম্বল, পলিথিন') },
  { id: 'hygiene', label: P('Soap, sanitary pads, baby items if needed', 'সাবান, স্যানিটারি প্যাড, প্রয়োজনে শিশুর জিনিস') },
  { id: 'matches', label: P('Matches or lighter in a plastic bag', 'প্লাস্টিকের ব্যাগে দেশলাই বা লাইটার') },
];

export interface Guide {
  id: string;
  icon: IconName;
  title: L10n;
  before: L10n[];
  during: L10n[];
  after: L10n[];
}

export const GUIDES: Guide[] = [
  {
    id: 'cyclone',
    icon: 'wind',
    title: P('Cyclone', 'ঘূর্ণিঝড়'),
    before: [
      P('Know your nearest cyclone shelter and the safest way to reach it.', 'কাছের আশ্রয়কেন্দ্র ও সেখানে যাওয়ার নিরাপদ পথ আগে থেকে জেনে রাখুন।'),
      P('Listen to warnings (radio, TV, 1090, volunteers’ megaphones) and keep your kit ready.', 'সতর্কবার্তা শুনুন (রেডিও, টিভি, ১০৯০, স্বেচ্ছাসেবকদের মাইকিং) এবং জরুরি ব্যাগ প্রস্তুত রাখুন।'),
      P('Store drinking water and dry food; keep documents in a waterproof bag.', 'খাবার পানি ও শুকনো খাবার রাখুন; কাগজপত্র পানিরোধী ব্যাগে রাখুন।'),
    ],
    during: [
      P('When told to evacuate, go to the shelter early with children, elders and people with disabilities first.', 'সরে যেতে বললে শিশু, বয়স্ক ও প্রতিবন্ধী ব্যক্তিদের আগে নিয়ে দ্রুত আশ্রয়কেন্দ্রে যান।'),
      P('Stay inside a strong building, away from windows. Do not go out when the wind calms — the eye may pass and the wind return.', 'মজবুত ঘরের ভেতরে জানালা থেকে দূরে থাকুন। বাতাস হঠাৎ থেমে গেলে বের হবেন না — ঝড়ের চোখ পার হয়ে আবার বাতাস আসতে পারে।'),
      P('Avoid the coast, riverbanks and embankments because of storm surge.', 'জলোচ্ছ্বাসের কারণে উপকূল, নদীর পাড় ও বাঁধ থেকে দূরে থাকুন।'),
    ],
    after: [
      P('Wait for the all-clear before going home. Watch for fallen electric wires.', 'নিরাপদ ঘোষণার পরে বাড়ি ফিরুন। ছিঁড়ে পড়া বিদ্যুতের তার থেকে সাবধান।'),
      P('Drink only safe water — boil it or use purification tablets.', 'শুধু নিরাপদ পানি পান করুন — ফুটিয়ে বা বিশুদ্ধকরণ ট্যাবলেট দিয়ে।'),
    ],
  },
  {
    id: 'flood',
    icon: 'droplet',
    title: P('Flood', 'বন্যা'),
    before: [
      P('Raise beds, stored food and seeds above the usual flood level.', 'চৌকি, খাবার ও বীজ সাধারণ বন্যার পানির উচ্চতার ওপরে তুলে রাখুন।'),
      P('Know where the high ground, shelter or embankment road is.', 'উঁচু জায়গা, আশ্রয়কেন্দ্র বা বাঁধের রাস্তা কোথায় তা জেনে রাখুন।'),
    ],
    during: [
      P('Never walk or drive through moving water — 15 cm can knock you down, 60 cm can carry a car.', 'চলমান পানির মধ্য দিয়ে হাঁটবেন বা গাড়ি চালাবেন না — ১৫ সেমি পানি মানুষকে ফেলে দিতে পারে, ৬০ সেমি গাড়ি ভাসিয়ে নিতে পারে।'),
      P('Keep children away from flood water; drowning is the main danger.', 'শিশুদের বন্যার পানি থেকে দূরে রাখুন; পানিতে ডুবে যাওয়াই প্রধান বিপদ।'),
      P('Switch off electricity at the main if water enters the house.', 'ঘরে পানি ঢুকলে মেইন সুইচ বন্ধ করুন।'),
    ],
    after: [
      P('Watch for snakes and diarrhoea; use ORS and safe water.', 'সাপ ও ডায়রিয়া থেকে সাবধান; খাবার স্যালাইন ও নিরাপদ পানি ব্যবহার করুন।'),
      P('Clean and disinfect the tube-well before using it again.', 'আবার ব্যবহারের আগে নলকূপ পরিষ্কার ও জীবাণুমুক্ত করুন।'),
    ],
  },
  {
    id: 'lightning',
    icon: 'zap',
    title: P('Lightning', 'বজ্রপাত'),
    before: [P('Thunderstorms are most common from March to May (kalbaishakhi). Check the sky before going to the field.', 'মার্চ থেকে মে (কালবৈশাখী) মাসে বজ্রঝড় বেশি হয়। মাঠে যাওয়ার আগে আকাশ দেখে নিন।')],
    during: [
      P('Go inside a building immediately. Stay away from open fields, water, tall trees and electric poles.', 'সাথে সাথে পাকা ঘরে ঢুকুন। খোলা মাঠ, পানি, উঁচু গাছ ও বিদ্যুতের খুঁটি থেকে দূরে থাকুন।'),
      P('If caught outside, crouch low on the balls of your feet with your ears covered — do not lie flat.', 'বাইরে আটকে গেলে পায়ের আঙুলের ওপর ভর দিয়ে নিচু হয়ে বসুন, কান ঢেকে রাখুন — মাটিতে শুয়ে পড়বেন না।'),
      P('Stay off boats and out of ponds; keep away from metal objects.', 'নৌকা ও পুকুর থেকে দূরে থাকুন; ধাতব জিনিস থেকে দূরে থাকুন।'),
    ],
    after: [P('Someone struck by lightning can be touched safely — call 999 and start CPR if they are not breathing.', 'বজ্রাহত ব্যক্তিকে ছোঁয়া নিরাপদ — ৯৯৯-এ কল করুন, শ্বাস না নিলে সিপিআর দিন।')],
  },
  {
    id: 'earthquake',
    icon: 'home',
    title: P('Earthquake', 'ভূমিকম্প'),
    before: [P('Fix heavy furniture to walls; know safe spots under sturdy tables.', 'ভারী আসবাব দেয়ালের সাথে আটকে রাখুন; মজবুত টেবিলের নিচের নিরাপদ জায়গা চিনে রাখুন।')],
    during: [
      P('Drop, cover and hold on: get under a sturdy table and hold it until the shaking stops.', 'নিচু হোন, মাথা ঢাকুন, শক্ত করে ধরে থাকুন: মজবুত টেবিলের নিচে ঢুকে কাঁপুনি থামা পর্যন্ত ধরে থাকুন।'),
      P('Do not use lifts or run down stairs while it is shaking; stay away from windows.', 'কাঁপার সময় লিফট ব্যবহার করবেন না বা সিঁড়ি দিয়ে দৌড়াবেন না; জানালা থেকে দূরে থাকুন।'),
    ],
    after: [P('Go to an open space; expect aftershocks. Check for gas leaks before lighting a fire.', 'খোলা জায়গায় যান; পরাঘাতের জন্য প্রস্তুত থাকুন। আগুন জ্বালানোর আগে গ্যাস লিক আছে কি না দেখুন।')],
  },
  {
    id: 'landslide',
    icon: 'alert',
    title: P('Landslide (hill areas)', 'পাহাড়ধস (পাহাড়ি এলাকা)'),
    before: [P('If you live on or below a hill slope, move to a safe place when heavy rain is forecast for several days.', 'পাহাড়ের ঢালে বা নিচে থাকলে কয়েক দিন ভারী বৃষ্টির পূর্বাভাস থাকলে নিরাপদ জায়গায় সরে যান।')],
    during: [P('Warning signs: new cracks, tilting trees or poles, muddy water, rumbling sounds. Leave immediately.', 'সতর্কসংকেত: নতুন ফাটল, হেলে পড়া গাছ বা খুঁটি, কাদাপানি, গুড়গুড় শব্দ। সাথে সাথে সরে যান।')],
    after: [P('Stay away from the slide area; more slides can follow.', 'ধসের এলাকা থেকে দূরে থাকুন; আরও ধস হতে পারে।')],
  },
  {
    id: 'heat',
    icon: 'sun',
    title: P('Heatwave', 'তাপপ্রবাহ'),
    before: [P('Keep ORS and water at home; plan outdoor work for early morning or evening.', 'ঘরে খাবার স্যালাইন ও পানি রাখুন; বাইরের কাজ ভোরে বা বিকেলে করুন।')],
    during: [
      P('Drink water often, wear light loose clothes and rest in the shade.', 'বারবার পানি পান করুন, হালকা ঢিলেঢালা কাপড় পরুন, ছায়ায় বিশ্রাম নিন।'),
      P('Danger signs: confusion, very hot dry skin, fainting — cool the person and call 999.', 'বিপদের লক্ষণ: বিভ্রান্তি, শরীর খুব গরম ও শুষ্ক, অজ্ঞান হয়ে যাওয়া — শরীর ঠান্ডা করুন ও ৯৯৯-এ কল করুন।'),
    ],
    after: [P('Check on elderly neighbours and young children.', 'বয়স্ক প্রতিবেশী ও ছোট শিশুদের খোঁজ নিন।')],
  },
  {
    id: 'fire',
    icon: 'alert',
    title: P('Fire', 'অগ্নিকাণ্ড'),
    before: [P('Keep a clear exit route; never lock emergency doors in buildings or markets.', 'বের হওয়ার পথ খোলা রাখুন; ভবন বা মার্কেটে জরুরি দরজা কখনো তালাবদ্ধ রাখবেন না।')],
    during: [
      P('Call 102 or 999. Leave immediately; crawl low under smoke.', '১০২ বা ৯৯৯-এ কল করুন। দ্রুত বের হয়ে যান; ধোঁয়ার নিচ দিয়ে হামাগুড়ি দিয়ে চলুন।'),
      P('Do not use lifts. Never go back inside for belongings.', 'লিফট ব্যবহার করবেন না। জিনিসপত্র আনতে আবার ভেতরে যাবেন না।'),
    ],
    after: [P('Cool burns with clean running water for 20 minutes; do not apply toothpaste or oil.', 'পোড়া জায়গায় ২০ মিনিট পরিষ্কার পানি ঢালুন; টুথপেস্ট বা তেল লাগাবেন না।')],
  },
];

export interface Signal {
  range: string;
  level: 'watch' | 'warning' | 'danger';
  meaning: L10n;
  action: L10n;
}

export const SEA_SIGNALS: Signal[] = [
  { range: '1–2', level: 'watch', meaning: P('Distant cautionary / warning: a storm far out at sea.', 'দূরবর্তী সতর্ক/হুঁশিয়ারি সংকেত: সাগরে দূরে ঝড়।'), action: P('Follow the news. Boats should be careful.', 'খবর শুনুন। নৌযানগুলো সাবধান থাকবে।') },
  { range: '3–4', level: 'warning', meaning: P('Local cautionary / warning: the port may get squally weather or a storm.', 'স্থানীয় সতর্ক/হুঁশিয়ারি সংকেত: বন্দর এলাকায় ঝোড়ো আবহাওয়া বা ঝড়ের আশঙ্কা।'), action: P('Get your kit ready and check where your shelter is. Fishing boats return to shore.', 'জরুরি ব্যাগ প্রস্তুত করুন, আশ্রয়কেন্দ্র কোথায় দেখে নিন। মাছ ধরার নৌকা তীরে ফিরে আসবে।') },
  { range: '5–7', level: 'danger', meaning: P('Danger: a cyclone is expected to hit the port area.', 'বিপদ সংকেত: বন্দর এলাকায় ঘূর্ণিঝড় আঘাত হানতে পারে।'), action: P('Be ready to move. Coastal and island people should go to shelters when told.', 'সরে যাওয়ার জন্য প্রস্তুত থাকুন। উপকূল ও চরের মানুষ নির্দেশ পেলে আশ্রয়কেন্দ্রে যাবেন।') },
  { range: '8–10', level: 'danger', meaning: P('Great danger: a severe cyclone is expected over or near the port.', 'মহাবিপদ সংকেত: বন্দর এলাকার ওপর বা কাছ দিয়ে প্রবল ঘূর্ণিঝড়।'), action: P('Go to the cyclone shelter now. Do not wait.', 'এখনই আশ্রয়কেন্দ্রে যান। অপেক্ষা করবেন না।') },
  { range: '11', level: 'danger', meaning: P('Communication with the warning centre has failed; bad weather is likely.', 'সতর্কতা কেন্দ্রের সাথে যোগাযোগ বিচ্ছিন্ন; দুর্যোগপূর্ণ আবহাওয়ার আশঙ্কা।'), action: P('Treat it as dangerous and follow local officials.', 'বিপজ্জনক ধরে নিন এবং স্থানীয় কর্তৃপক্ষের নির্দেশ মানুন।') },
];

export const RIVER_SIGNALS: Signal[] = [
  { range: '1', level: 'watch', meaning: P('River port cautionary signal: squally weather possible.', 'নৌ-বন্দর সতর্ক সংকেত: ঝোড়ো হাওয়ার সম্ভাবনা।'), action: P('Small boats should be careful.', 'ছোট নৌযান সাবধানে চলবে।') },
  { range: '2', level: 'warning', meaning: P('Warning signal: a storm may reach the area.', 'হুঁশিয়ারি সংকেত: এলাকায় ঝড় আসতে পারে।'), action: P('Launches and small boats should stay at the ghat.', 'লঞ্চ ও ছোট নৌযান ঘাটে থাকবে।') },
  { range: '3–4', level: 'danger', meaning: P('Danger / great danger: a storm is expected to hit the river port.', 'বিপদ/মহাবিপদ সংকেত: নৌ-বন্দরে ঝড় আঘাত হানতে পারে।'), action: P('All boats and launches stop. Move to safety.', 'সব নৌযান ও লঞ্চ চলাচল বন্ধ। নিরাপদ স্থানে যান।') },
];
