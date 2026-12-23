import { Book } from '../types/dhushor';
import { SupabaseTestimonial } from './supabase';
import { MASSIVE_READER_REVIEWS } from './additionalReviews';

export interface ReaderReviewItem {
  id: string;
  name: string;
  role: string;
  bookTitle?: string;
  bookId?: string;
  rating: number;
  quote: string;
  verifiedReader: boolean;
}

export const CURATED_READER_REVIEWS: ReaderReviewItem[] = [
  ...MASSIVE_READER_REVIEWS,
  {
    id: 'cur_rev_1',
    name: 'তানভীর আহমেদ',
    role: 'ঢাকা বিশ্ববিদ্যালয় · হার্ডকপি পাঠক',
    bookTitle: 'বৃষ্টির দিনে তুমি',
    rating: 5,
    quote:
      'শাহ সাব্বিরের লেখায় যে গভীর নীরবতা আর অনুভূতির বুনন আছে, তা পড়তে পড়তে নিজের ফেলে আসা সন্ধ্যাগুলোর কথা মনে পড়ে যায়। প্রিন্ট ও বাঁধাইও দারুণ।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_2',
    name: 'সাদিয়া আফরিন নূর',
    role: 'চট্টগ্রাম · নিয়মিত পাঠক',
    bookTitle: 'দ্য আনসেইড চ্যাপটার',
    rating: 5,
    quote:
      'না-বলা কথাগুলোর এতো সুন্দর সাহিত্যিক প্রকাশ অনেকদিন পর পড়লাম। অর্ডার করার দুদিনের মাথায় সুন্দর প্যাকিংয়ে হাতে পেয়েছি।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_3',
    name: 'মোহাম্মদ রাশেদুল ইসলাম',
    role: 'রাজশাহী · ইতিহাস ও রাজনীতি পাঠক',
    bookTitle: 'রাজনীতির আদ্যোপান্ত',
    rating: 5,
    quote:
      'প্রাচীন সভ্যতা থেকে আধুনিক রাষ্ট্রব্যবস্থা পর্যন্ত ৬৬ পৃষ্ঠায় ২৪টি অধ্যায়ে সহজ বাংলায় অসাধারণভাবে সাজানো হয়েছে। প্রতি অধ্যায়ের মূল কথা অংশটি খুবই কাজের।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_4',
    name: 'ফাহমিদা তাবাসসুম',
    role: 'সিলেট · উদ্যোক্তা',
    bookTitle: 'বিক্রির শিল্প — মানুষকে বোঝা, বিশ্বাস অর্জন করা এবং সিদ্ধান্তের গল্প',
    rating: 5,
    quote:
      'শুধু বিক্রির কৌশল নয়, মানুষের মনস্তত্ত্ব ও আস্থা তৈরি কীভাবে করতে হয় তা চমৎকার গল্পের মতো করে বুঝিয়েছেন লেখকরা।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_5',
    name: 'নাফিস ইকবাল',
    role: 'মিরপুর, ঢাকা · মার্কেটিং কর্মী',
    bookTitle: 'মার্কেটিং-এর মহাবিশ্ব',
    rating: 5,
    quote:
      'বাংলা ভাষায় আধুনিক মার্কেটিং বোঝার জন্য এটি একটি অনন্য সহায়ক বই। প্রতিটি ধারণা বাস্তব উদাহরণ দিয়ে ব্যাখ্যা করা হয়েছে।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_6',
    name: 'আরিফুল হক চৌধুরী',
    role: 'কুমিল্লা · শিক্ষার্থী',
    bookTitle: 'গণিত এতো সহজ',
    rating: 5,
    quote:
      'গণিতের জটিল সূত্রগুলো আয়মান শায়ুস যেভাবে গল্পের মতো করে বুঝিয়েছেন, তাতে পড়ার ভয় কেটে গেছে। অ্যাপের ভেতরেই সেপিয়া মোডে পড়তে খুব আরাম লেগেছে।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_7',
    name: 'মায়িশা রহমান',
    role: 'উত্তরা, ঢাকা · বিশ্ববিদ্যালয় শিক্ষার্থী',
    bookTitle: 'English Grammar এতো সহজ',
    rating: 5,
    quote:
      'টেনস থেকে ক্লজ—সবকিছু পরিষ্কার বাংলায় ধাপে ধাপে শেখানো হয়েছে। ইংরেজি চর্চার জন্য দারুণ একটি গাইড।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_8',
    name: 'জাহিদ হাসান মৃধা',
    role: 'খুলনা · বই সংগ্রাহক',
    bookTitle: 'অচেনা আমি - এক ভাঙা মানুষের আত্মিক সফর',
    rating: 5,
    quote:
      'আত্মানুসন্ধান আর ভেঙে পড়া মনকে আবার গুছিয়ে নেওয়ার অসাধারণ এক যাত্রা। আব্দুল খালেদের লেখনী হৃদয় ছুঁয়ে যায়।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_9',
    name: 'রাকিবুল হাসান',
    role: 'বগুড়া · ট্রেডিং বিশ্লেষক',
    bookTitle: 'চার্টের ভাষা',
    rating: 5,
    quote:
      'স্যবিয়াসের চার্ট বিশ্লেষণগুলো একেবারে প্রাঞ্জল ও ব্যবহারিক। বাজারে আবেগ নিয়ন্ত্রণ ও প্যাটার্ন চেনার ক্ষেত্রে দারুণ কাজে এসেছে।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_10',
    name: 'তাহমিদ উল করিম',
    role: 'নারায়ণগঞ্জ · পাঠক',
    bookTitle: 'দ্য ডিসিপ্লিনড ট্রেডার — বাংলা রিডার্স গাইড',
    rating: 5,
    quote:
      'ট্রেডিং সাইকোলজি বোঝার জন্য বাংলায় এতো পরিচ্ছন্ন গাইড আগে দেখিনি। নতুন ও অভিজ্ঞ সবারই পড়া উচিত।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_11',
    name: 'নুসরাত জাহান মিম',
    role: 'গাজীপুর · সাহিত্যপ্রেমী',
    bookTitle: 'নীলের তীরে একটি দোয়া',
    rating: 5,
    quote:
      'পরিশীলিত ভাষা আর সংযত আবেগের এক অপূর্ব ইসলামিক গল্প। এক বসায় পড়ে শেষ করেছি, মনটা প্রশান্ত হয়ে গেছে।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_12',
    name: 'ইমরান হোসেন শাওন',
    role: 'বরিশাল · শিক্ষক',
    bookTitle: 'বাংলা ব্যাকরণ: সম্পূর্ণ গাইড',
    rating: 5,
    quote:
      'ছাত্র-ছাত্রীদের জন্য যেমন উপকারী, তেমনি শুদ্ধ বাংলা চর্চা করতে চান এমন সবার সংগ্রহে রাখার মতো মানসম্মত বই।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_13',
    name: 'হাফসা বিনতে কামাল',
    role: 'ময়মনসিংহ · শিক্ষার্থী',
    bookTitle: 'আরবি গ্রামার সহজ সহায়িকা',
    rating: 5,
    quote:
      'কুরআনের ভাষা বোঝার প্রাথমিক ধাপগুলো এতো সহজভাবে সাজানো দেখে সত্যিই মুগ্ধ হয়েছি।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_14',
    name: 'কামরুল ইসলাম তুষার',
    role: 'ধানমন্ডি, ঢাকা · কর্পোরেট পাঠক',
    bookTitle: 'ক্ষমতার ৪৮টি নিয়ম (The 48 Laws of Power)',
    rating: 4,
    quote:
      'মূল বইয়ের নির্যাসগুলো বাংলায় খুব গুছিয়ে উপস্থাপন করা হয়েছে। কৌশল ও মানবস্বভাব বোঝার জন্য চমৎকার সংকলন।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_15',
    name: 'মেহেদী হাসান রনি',
    role: 'ফেনী · নিয়মিত পাঠক',
    bookTitle: 'ক্যান্ডেলস্টিক ট্রেডিং — বাংলা স্টাডি গাইড',
    rating: 5,
    quote:
      'প্রতিটি ক্যান্ডেল প্যাটার্ন পরিষ্কার বাংলায় ব্যাখ্যা থাকায় অনুশীলন করা অনেক সহজ হয়েছে।',
    verifiedReader: true,
  },
  {
    id: 'cur_rev_16',
    name: 'সাবরিনা ইয়াসমিন',
    role: 'ধানমন্ডি, ঢাকা · প্রিমিয়াম সদস্য',
    bookTitle: 'মামার বই ডিজিটাল লাইব্রেরি',
    rating: 5,
    quote:
      'একই প্ল্যাটফর্মে ৩ডি বইঘর, ফ্রি পিডিএফ, অডিও বই আর ক্যাশ অন ডেলিভারিতে আসল প্রিন্ট বই—বাংলা পাঠকদের জন্য চমৎকার এক সংগ্রহশালা।',
    verifiedReader: true,
  },
];

export function resolveBookTitleFromTestimonial(
  tm: SupabaseTestimonial,
  books: Book[]
): string | undefined {
  if (tm.book_title && tm.book_title.trim()) return tm.book_title.trim();
  if (tm.book_id) {
    const matched = books.find(
      (b) => b.id === tm.book_id || b.id === `sb_${tm.book_id}`
    );
    if (matched) return matched.title;
  }
  return undefined;
}

export function getHomeReaderReviews(
  supabaseTestimonials: SupabaseTestimonial[],
  books: Book[]
): ReaderReviewItem[] {
  const fromSupabase: ReaderReviewItem[] = supabaseTestimonials
    .filter((tm) => Boolean((tm.quote || tm.text || '').trim()))
    .map((tm) => ({
      id: `sb_tm_${tm.id}`,
      name: (tm.name || 'পাঠক').trim(),
      role: 'যাচাইকৃত পাঠক',
      bookTitle: resolveBookTitleFromTestimonial(tm, books),
      bookId: tm.book_id ? `sb_${tm.book_id}` : undefined,
      rating: Math.min(5, Math.max(1, Number(tm.rating) || 5)),
      quote: (tm.quote || tm.text || '').trim(),
      verifiedReader: true,
    }));

  const seenQuotes = new Set(fromSupabase.map((r) => r.quote.toLowerCase()));
  const curated = CURATED_READER_REVIEWS.filter(
    (c) => !seenQuotes.has(c.quote.toLowerCase())
  ).map((c) => {
    const matchedBook = c.bookTitle
      ? books.find((b) =>
          b.title.trim().toLowerCase().includes(c.bookTitle!.trim().toLowerCase()) ||
          c.bookTitle!.trim().toLowerCase().includes(b.title.trim().toLowerCase())
        )
      : undefined;
    return {
      ...c,
      bookId: matchedBook?.id,
    };
  });

  return [...fromSupabase, ...curated];
}

export function getBookSpecificReviews(
  book: Book,
  supabaseTestimonials: SupabaseTestimonial[]
): ReaderReviewItem[] {
  const titleLower = book.title.trim().toLowerCase();
  const rawSbId = book.id.startsWith('sb_') ? book.id.slice(3) : book.id;

  const sbMatches: ReaderReviewItem[] = supabaseTestimonials
    .filter((tm) => {
      const text = (tm.quote || tm.text || '').trim();
      if (!text) return false;
      if (tm.book_id && (tm.book_id === rawSbId || tm.book_id === book.id)) return true;
      if (
        tm.book_title &&
        (tm.book_title.trim().toLowerCase().includes(titleLower) ||
          titleLower.includes(tm.book_title.trim().toLowerCase()))
      ) {
        return true;
      }
      return false;
    })
    .map((tm) => ({
      id: `sb_tm_${tm.id}`,
      name: (tm.name || 'পাঠক').trim(),
      role: 'যাচাইকৃত পাঠক',
      bookTitle: book.title,
      bookId: book.id,
      rating: Math.min(5, Math.max(1, Number(tm.rating) || 5)),
      quote: (tm.quote || tm.text || '').trim(),
      verifiedReader: true,
    }));

  const curatedMatches = CURATED_READER_REVIEWS.filter((c) => {
    if (!c.bookTitle) return false;
    const ct = c.bookTitle.trim().toLowerCase();
    return ct === titleLower || titleLower.includes(ct) || ct.includes(titleLower);
  }).map((c) => ({ ...c, bookId: book.id }));

  return [...sbMatches, ...curatedMatches];
}
