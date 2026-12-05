export interface HolidayInfo {
  isRedDay: boolean;
  type: 'Gazetted Holiday' | 'Weekly Off' | 'Restricted Holiday';
  description: string;
}

export const SPM_NIWAS_CALENDAR_2026 = {
  year: 2026,
  reference: 'NO. C.G.E.W.C.C./Kol/Holiday-2026/2025-26/16 dated 16.09.2025',
  gazettedHolidays: {
    '2026-01-23': "Basant Panchami / Netaji Subhash Chandra Bose's Birthday / Sri Panchami",
    '2026-01-26': 'Republic Day',
    '2026-03-04': 'Holi',
    '2026-03-21': 'Id-ul-Fitr',
    '2026-03-31': 'Mahavir Jayanti',
    '2026-04-03': 'Good Friday',
    '2026-05-01': 'Buddha Purnima',
    '2026-05-27': 'Id-Uz-Zuha (Bakrid)',
    '2026-06-26': 'Muharram',
    '2026-08-15': 'Independence Day',
    '2026-08-26': 'Milad-un-Nabi (Birth Day of Prophet Mohammad)',
    '2026-10-02': "Mahatma Gandhi's Birth Day",
    '2026-10-19': 'Dussehra (Maha Ashtami)',
    '2026-10-20': 'Dussehra (Mahanavami)',
    '2026-11-08': 'Diwali (Deepavali)',
    '2026-11-24': "Guru Nanak's Birthday",
    '2026-12-25': 'Christmas Day',
  } as Record<string, string>,
  restrictedHolidays: {
    '2026-01-01': "New Year's Day",
    '2026-01-03': "Hazarat Ali's Birthday",
    '2026-01-14': 'Makar Sankranti',
    '2026-01-28': 'Jan-Republic Day (Restricted)',
    '2026-02-01': 'Guru Ravidas Birthday',
    '2026-02-12': 'Birthday of Swami Dayanand Saraswati',
    '2026-02-15': 'Maha Shivaratri',
    '2026-02-19': 'Shivaji Jayanti',
    '2026-03-03': 'Holika Dahan / Dolyatra',
    '2026-03-19': 'Chaitra Sukladi / Gudi Padava / Ugadi / Cheti Chand',
    '2026-03-20': 'Jamat-ul-Vida',
    '2026-03-26': 'Ram Navami',
    '2026-04-05': 'Easter Sunday',
    '2026-04-14': 'Vaisakhi / Vishu / Meshadi',
    '2026-04-15': 'Vaisakhadi (Bengal) / Bohag Bihu (Assam)',
    '2026-05-09': 'Birthday of Guru Rabindranath Tagore',
    '2026-07-16': 'Rath Yatra',
    '2026-08-28': 'Raksha Bandhan',
    '2026-09-04': 'Janmashtami',
    '2026-09-14': 'Ganesha Chaturthi / Vinayaka Chaturthi',
    '2026-10-18': 'Dussehra (Saptami)',
    '2026-10-26': "Maharshi Valmiki's Birthday",
    '2026-10-29': 'Karaka Chaturthi (Karwa Chouth)',
    '2026-11-09': 'Govardhan Puja',
    '2026-11-11': 'Bhai Duj',
    '2026-11-15': 'Chhat Puja',
    '2026-11-18': 'Jagaddhatri Puja',
    '2026-12-23': "Hazrat Ali's Birthday",
    '2026-12-24': 'Christmas Eve',
  } as Record<string, string>,
};

export function getSpmNiwasHoliday2026(dateStr: string): HolidayInfo | null {
  const normalized = String(dateStr || '').trim().split(' ')[0];
  if (!normalized) return null;

  const gazetted = SPM_NIWAS_CALENDAR_2026.gazettedHolidays[normalized];
  if (gazetted) {
    return { isRedDay: true, type: 'Gazetted Holiday', description: gazetted };
  }

  const parsed = new Date(`${normalized}T00:00:00`);
  const dayOfWeek = !isNaN(parsed.getTime()) ? parsed.getDay() : -1;
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return {
      isRedDay: true,
      type: 'Weekly Off',
      description: dayOfWeek === 0 ? 'Sunday' : 'Saturday',
    };
  }

  const restricted = SPM_NIWAS_CALENDAR_2026.restrictedHolidays[normalized];
  if (restricted) {
    return { isRedDay: false, type: 'Restricted Holiday', description: restricted };
  }

  return null;
}

export const MONTH_NAMES_2026 = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const WEEKDAY_HEADERS_MON = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
