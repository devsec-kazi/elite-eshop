/**
 * Elite Convocation — Centralized Business Configuration
 * Edit this single file to update contact numbers, showroom address,
 * mobile wallet merchant numbers, delivery fees, and company details.
 */

export const BUSINESS_CONFIG = {
  brandName: 'Elite Convocation',
  brandNameBn: 'এলিট কনভোকেশন',
  parentGroup: 'Elite Business Group',
  parentGroupBn: 'এলিট বিজনেস গ্রুপ',
  founder: 'Kazi Ashrafuzzaman',
  founderBn: 'কাজী আশরাফুজ্জামান',

  // Contact & Showroom (Edit with your live numbers & address)
  phone: '+880 1700-000000',
  whatsappDigits: '8801700000000',
  email: 'hello@eliteconvocation.com',
  adminEmail: 'eliteconvocation@gmail.com',
  addressEn: 'House 24, Road 7, Dhanmondi, Dhaka 1205, Bangladesh',
  addressBn: 'বাড়ি ২৪, রোড ৭, ধানমন্ডি, ঢাকা ১২০৫, বাংলাদেশ',
  hoursEn: 'Saturday – Thursday · 10:00 AM – 8:00 PM',
  hoursBn: 'শনিবার – বৃহস্পতিবার · সকাল ১০:০০ – রাত ৮:০০',
  mapEmbedUrl:
    'https://www.google.com/maps?q=Dhanmondi,+Dhaka+1205,+Bangladesh&output=embed',

  // Mobile Wallet Merchant Numbers (Edit with your live merchant/agent numbers)
  payments: {
    bkash: '01700-000001',
    nagad: '01700-000002',
    rocket: '01700-000003',
  },

  // Default Delivery Charges (in BDT)
  delivery: {
    dhakaFee: 80,
    outsideDhakaFee: 150,
    freeDeliveryThreshold: 5500,
  },

  // Clothing size choices; size 48 is the free size.
  sizeChart: [
    { size: '40', heightRange: '—', chest: '—', gownLength: '—' },
    { size: '42', heightRange: '—', chest: '—', gownLength: '—' },
    { size: '44', heightRange: '—', chest: '—', gownLength: '—' },
    { size: '46', heightRange: '—', chest: '—', gownLength: '—' },
    { size: '48 (Free Size)', heightRange: 'Free size', chest: '—', gownLength: '—' },
    { size: '50', heightRange: '—', chest: '—', gownLength: '—' },
    { size: '52', heightRange: '—', chest: '—', gownLength: '—' },
  ],

  divisions: [
    'Dhaka',
    'Chattogram',
    'Rajshahi',
    'Sylhet',
    'Khulna',
    'Rangpur',
    'Barishal',
    'Mymensingh',
  ],

  districts: [
    { name: 'Dhaka', bn: 'ঢাকা', division: 'Dhaka', isDhakaMetro: true },
    { name: 'Gazipur', bn: 'গাজীপুর', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Narayanganj', bn: 'নারায়ণগঞ্জ', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Savar (Dhaka)', bn: 'সাভার (ঢাকা)', division: 'Dhaka', isDhakaMetro: true },
    { name: 'Tangail', bn: 'টাঙ্গাইল', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Narsingdi', bn: 'নরসিংদী', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Manikganj', bn: 'মানিকগঞ্জ', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Munshiganj', bn: 'মুন্সীগঞ্জ', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Faridpur', bn: 'ফরিদপুর', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Kishoreganj', bn: 'কিশোরগঞ্জ', division: 'Dhaka', isDhakaMetro: false },
    { name: 'Chattogram', bn: 'চট্টগ্রাম', division: 'Chattogram', isDhakaMetro: false },
    { name: 'Cox’s Bazar', bn: 'কক্সবাজার', division: 'Chattogram', isDhakaMetro: false },
    { name: 'Cumilla', bn: 'কুমিল্লা', division: 'Chattogram', isDhakaMetro: false },
    { name: 'Noakhali', bn: 'নোয়াখালী', division: 'Chattogram', isDhakaMetro: false },
    { name: 'Feni', bn: 'ফেনী', division: 'Chattogram', isDhakaMetro: false },
    { name: 'Brahmanbaria', bn: 'ব্রাহ্মণবাড়িয়া', division: 'Chattogram', isDhakaMetro: false },
    { name: 'Rajshahi', bn: 'রাজশাহী', division: 'Rajshahi', isDhakaMetro: false },
    { name: 'Bogura', bn: 'বগুড়া', division: 'Rajshahi', isDhakaMetro: false },
    { name: 'Pabna', bn: 'পাবনা', division: 'Rajshahi', isDhakaMetro: false },
    { name: 'Sirajganj', bn: 'সিরাজগঞ্জ', division: 'Rajshahi', isDhakaMetro: false },
    { name: 'Naogaon', bn: 'নওগাঁ', division: 'Rajshahi', isDhakaMetro: false },
    { name: 'Natore', bn: 'নাটোর', division: 'Rajshahi', isDhakaMetro: false },
    { name: 'Sylhet', bn: 'সিলেট', division: 'Sylhet', isDhakaMetro: false },
    { name: 'Moulvibazar', bn: 'মৌলভীবাজার', division: 'Sylhet', isDhakaMetro: false },
    { name: 'Habiganj', bn: 'হবিগঞ্জ', division: 'Sylhet', isDhakaMetro: false },
    { name: 'Sunamganj', bn: 'সুনামগঞ্জ', division: 'Sylhet', isDhakaMetro: false },
    { name: 'Khulna', bn: 'খুলনা', division: 'Khulna', isDhakaMetro: false },
    { name: 'Jashore', bn: 'যশোর', division: 'Khulna', isDhakaMetro: false },
    { name: 'Kushtia', bn: 'কুষ্টিয়া', division: 'Khulna', isDhakaMetro: false },
    { name: 'Satkhira', bn: 'সাতক্ষীরা', division: 'Khulna', isDhakaMetro: false },
    { name: 'Rangpur', bn: 'রংপুর', division: 'Rangpur', isDhakaMetro: false },
    { name: 'Dinajpur', bn: 'দিনাজপুর', division: 'Rangpur', isDhakaMetro: false },
    { name: 'Barishal', bn: 'বরিশাল', division: 'Barishal', isDhakaMetro: false },
    { name: 'Patuakhali', bn: 'পটুয়াখালী', division: 'Barishal', isDhakaMetro: false },
    { name: 'Mymensingh', bn: 'ময়মনসিংহ', division: 'Mymensingh', isDhakaMetro: false },
    { name: 'Jamalpur', bn: 'জামালপুর', division: 'Mymensingh', isDhakaMetro: false },
  ],
} as const;

export function buildWhatsAppLink(message: string): string {
  return `https://wa.me/${BUSINESS_CONFIG.whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export function formatBDT(amount: number): string {
  return `৳${amount.toLocaleString('en-BD')}`;
}
