import type {
  CategorizationMethod,
  Category,
  MerchantRule,
  TransactionType,
} from '@/types/finance';
import { findCategoryByName } from './categories';

interface CategorizationResult {
  category_id: string;
  category_name: string;
  confidence_score: number;
  categorization_method: CategorizationMethod;
  needs_review: boolean;
  normalized_merchant: string;
}

const MERCHANT_CATALOG: Array<{
  pattern: RegExp;
  merchant: string;
  category: string;
  confidence: number;
}> = [
  // Food & Dining
  { pattern: /\bswiggy\b(?!.*instamart)/i, merchant: 'Swiggy', category: 'Food & Dining', confidence: 0.97 },
  { pattern: /\bzomato\b/i, merchant: 'Zomato', category: 'Food & Dining', confidence: 0.97 },
  { pattern: /\beatclub\b|\bbehrouz\b|\bfaasos\b|\boven\s?story\b/i, merchant: 'EatClub / Rebel Foods', category: 'Food & Dining', confidence: 0.94 },
  { pattern: /\bdominos\b|\bpizza\s?hut\b|\bmcdonald|\bkfc\b|\bburger\s?king\b|\bsubway\b/i, merchant: 'QSR Dining', category: 'Food & Dining', confidence: 0.95 },
  { pattern: /\bstarbucks\b|\bthird\s?wave\b|\bblue\s?tokai\b|\bchai\s?point\b|\bchaayos\b|\bcafe\s?coffee/i, merchant: 'Cafe / Coffee', category: 'Food & Dining', confidence: 0.94 },
  { pattern: /\bhaldiram|\bbikanervala|\bsagar\s?ratna|\bbarbeque\b|\budupi\b|\bdarshini\b/i, merchant: 'Restaurant', category: 'Food & Dining', confidence: 0.9 },

  // Groceries
  { pattern: /\bblinkit\b|\bgrofers\b/i, merchant: 'Blinkit', category: 'Groceries', confidence: 0.97 },
  { pattern: /\bzepto\b/i, merchant: 'Zepto', category: 'Groceries', confidence: 0.97 },
  { pattern: /\bswiggy\s*instamart\b|\binstamart\b/i, merchant: 'Swiggy Instamart', category: 'Groceries', confidence: 0.97 },
  { pattern: /\bbigbasket\b|\bbb\s?daily\b/i, merchant: 'BigBasket', category: 'Groceries', confidence: 0.97 },
  { pattern: /\bdmart\b|\bd-mart\b|\bjiomart\b|\breliance\s?fresh\b|\breliance\s?smart\b|\bmor\b|\bmore\s?supermarket\b|\bnature'?s\s?basket\b/i, merchant: 'Supermarket', category: 'Groceries', confidence: 0.94 },
  { pattern: /\bmilk\s?basket\b|\bcountry\s?delight\b|\bamul\b/i, merchant: 'Dairy & Groceries', category: 'Groceries', confidence: 0.92 },

  // Transportation
  { pattern: /\buber\b/i, merchant: 'Uber', category: 'Transportation', confidence: 0.96 },
  { pattern: /\bola\b|\bola\s?cabs\b/i, merchant: 'Ola', category: 'Transportation', confidence: 0.96 },
  { pattern: /\brapido\b|\bnamma\s?yatri\b|\bblu\s?smart\b|\bmeru\b/i, merchant: 'Ride Hailing', category: 'Transportation', confidence: 0.94 },
  { pattern: /\bmetro\b|\bdmrc\b|\bbmrc\b|\bchalo\b|\bbmtc\b|\bbest\s?bus\b/i, merchant: 'Metro / Transit', category: 'Transportation', confidence: 0.93 },
  { pattern: /\bfastag\b|\bnhai\b|\btoll\b|\bhp\s?pay\b|\bindian\s?oil\b|\bbpcl\b|\bhpcl\b|\bshell\b|\bpetrol\b|\bfuel\b/i, merchant: 'Fuel & Tolls', category: 'Transportation', confidence: 0.93 },

  // Shopping
  { pattern: /\bamazon\b(?!.*prime\s?video)/i, merchant: 'Amazon', category: 'Shopping', confidence: 0.94 },
  { pattern: /\bflipkart\b/i, merchant: 'Flipkart', category: 'Shopping', confidence: 0.95 },
  { pattern: /\bmyntra\b|\bajio\b|\bmeesho\b|\btata\s?cliq\b|\buniqlo\b|\bzara\b|\bh&m\b|\bwestside\b|\bzudio\b/i, merchant: 'Fashion & Retail', category: 'Shopping', confidence: 0.94 },
  { pattern: /\bcroma\b|\breliance\s?digital\b|\bvijay\s?sales\b|\bapple\s?store\b|\bdecathlon\b|\bikea\b/i, merchant: 'Electronics & Home', category: 'Shopping', confidence: 0.93 },

  // Subscriptions
  { pattern: /\bnetflix\b/i, merchant: 'Netflix', category: 'Subscriptions', confidence: 0.98 },
  { pattern: /\bspotify\b/i, merchant: 'Spotify', category: 'Subscriptions', confidence: 0.98 },
  { pattern: /\byoutube\s?premium\b|\bgoogle\s?one\b|\bicloud\b|\bapple\s?one\b/i, merchant: 'Digital Subscription', category: 'Subscriptions', confidence: 0.95 },
  { pattern: /\bamazon\s?prime\b|\bhotstar\b|\bdisney\b|\bjio\s?cinema\b|\bsony\s?liv\b|\bzee5\b/i, merchant: 'Streaming Subscription', category: 'Subscriptions', confidence: 0.96 },
  { pattern: /\bchatgpt\b|\bopenai\b|\bnotion\b|\bcanva\b|\bgithub\b|\bclaude\b/i, merchant: 'Software Subscription', category: 'Subscriptions', confidence: 0.95 },

  // Entertainment
  { pattern: /\bbookmyshow\b|\bbms\b|\bpvr\b|\binox\b|\bcinepolis\b|\bpaytm\s?insider\b/i, merchant: 'Movies & Events', category: 'Entertainment', confidence: 0.96 },
  { pattern: /\bsteam\b|\bplaystation\b|\bxbox\b|\bvalorant\b/i, merchant: 'Gaming', category: 'Entertainment', confidence: 0.93 },

  // Bills & Utilities
  { pattern: /\bairtel\b|\bjio\b(?!.*mart|\s?cinema)|\bvodafone\b|\bvi\b|\bbsnl\b|\bact\s?fibernet\b|\bhathway\b/i, merchant: 'Telecom & Broadband', category: 'Bills & Utilities', confidence: 0.94 },
  { pattern: /\bbescom\b|\bmsedcl\b|\btata\s?power\b|\badani\s?elec|\btorrent\s?power\b|\bbses\b|\bmahanagar\s?gas\b|\bindane\b|\bhp\s?gas\b|\bbharat\s?gas\b/i, merchant: 'Electricity & Gas', category: 'Bills & Utilities', confidence: 0.96 },
  { pattern: /\bbbsp\b|\bbbbs\b|\bcred\s?bill\b|\belectricity\b|\bwater\s?bill\b|\brecharge\b|\bpostpaid\b|\bdth\b|\btata\s?play\b/i, merchant: 'Utility Bill', category: 'Bills & Utilities', confidence: 0.91 },

  // Travel
  { pattern: /\birctc\b|\bindigo\b|\bair\s?india\b|\bvistara\b|\bakasa\b|\bspicejet\b|\bredbus\b|\babhibus\b/i, merchant: 'Transit & Flights', category: 'Travel', confidence: 0.96 },
  { pattern: /\bmakemytrip\b|\bgoibibo\b|\bcleartrip\b|\byatra\b|\boyo\b|\bairbnb\b|\bbooking\.com\b|\bixigo\b/i, merchant: 'Travel & Stay', category: 'Travel', confidence: 0.95 },

  // Education
  { pattern: /\budemy\b|\bcoursera\b|\bupgrad\b|\bunacademy\b|\bphysics\s?wallah\b|\bscaler\b|\bbyju|\bedx\b|\bswayam\b|\bexam\s?fee\b|\btuition\b|\bcollege\b|\buniversity\b/i, merchant: 'Education', category: 'Education', confidence: 0.94 },

  // Healthcare
  { pattern: /\bapollo\b|\bpharmeasy\b|\b1mg\b|\btata\s?1mg\b|\bnetmeds\b|\bpracto\b|\bmedplus\b|\bmax\s?health|\bfortis\b|\bmanipal\b|\blal\s?path|\bthyrocare\b/i, merchant: 'Healthcare & Pharmacy', category: 'Healthcare', confidence: 0.95 },

  // Rent & Housing
  { pattern: /\bnobroker\b|\bmagicbricks\b|\bmygate\b|\brent\b|\bmaintenance\b|\bsociety\s?charge/i, merchant: 'Rent & Housing', category: 'Rent & Housing', confidence: 0.93 },

  // Personal Care
  { pattern: /\bnykaa\b|\bpurplle\b|\bsephora\b|\burban\s?company\b|\burbanclap\b|\bcult\.?fit\b|\bgym\b|\bsalon\b|\blooks\b/i, merchant: 'Personal Care & Fitness', category: 'Personal Care', confidence: 0.93 },

  // Investments
  { pattern: /\bzerodha\b|\bgroww\b|\bkuvera\b|\bupstox\b|\bangel\s?one\b|\bcoin\b|\bindmoney\b|\bsmallcase\b|\bppf\b|\bnps\b|\bsip\b|\bmutual\s?fund\b/i, merchant: 'Investments', category: 'Investments', confidence: 0.96 },
];

const KEYWORD_RULES: Array<{
  pattern: RegExp;
  category: string;
  confidence: number;
}> = [
  { pattern: /\b(biryani|dosa|thali|chai|coffee|bakery|sweet|mess|canteen|tiffin|dhaba|pizza|burger|dinner|lunch|breakfast|food)\b/i, category: 'Food & Dining', confidence: 0.84 },
  { pattern: /\b(grocery|groceries|vegetables|fruits|kirana|dairy|milk|provisions|supermarket)\b/i, category: 'Groceries', confidence: 0.85 },
  { pattern: /\b(cab|auto|rickshaw|taxi|parking|petrol|diesel|fuel|metro|bus\s?pass)\b/i, category: 'Transportation', confidence: 0.82 },
  { pattern: /\b(mall|apparel|shoes|clothes|electronics|accessories|gadget|watch|store)\b/i, category: 'Shopping', confidence: 0.78 },
  { pattern: /\b(movie|cinema|concert|ticket|bowling|arcade|gaming)\b/i, category: 'Entertainment', confidence: 0.82 },
  { pattern: /\b(electricity|broadband|wifi|internet|mobile\s?bill|recharge|gas\s?bill|water\s?bill|utility)\b/i, category: 'Bills & Utilities', confidence: 0.86 },
  { pattern: /\b(course|books|stationery|workshop|tuition|library|certification|exam)\b/i, category: 'Education', confidence: 0.82 },
  { pattern: /\b(pharmacy|medical|hospital|clinic|doctor|dental|medicine|lab\s?test|diagnostic)\b/i, category: 'Healthcare', confidence: 0.86 },
  { pattern: /\b(house\s?rent|flat\s?rent|pg\s?rent|hostel\s?fee|deposit|maintenance|brokerage)\b/i, category: 'Rent & Housing', confidence: 0.88 },
  { pattern: /\b(flight|train|hotel|resort|trip|luggage|airport)\b/i, category: 'Travel', confidence: 0.82 },
  { pattern: /\b(subscription|membership|plan\s?renewal|auto-debit|autopay|mandate)\b/i, category: 'Subscriptions', confidence: 0.84 },
  { pattern: /\b(salon|haircut|grooming|skincare|fitness|yoga|gym)\b/i, category: 'Personal Care', confidence: 0.82 },
  { pattern: /\b(sip|mutual\s?fund|equity|stocks|nps|ppf|fd|fixed\s?deposit|gold\s?bond)\b/i, category: 'Investments', confidence: 0.88 },
  { pattern: /\b(salary|stipend|payroll|freelance|invoice|payout|bonus|dividend|interest\s?credit|refund|cashback|reimbursement)\b/i, category: 'Income', confidence: 0.9 },
  { pattern: /\b(self\s?transfer|neft|imps|rtgs|upi\s?transfer|sent\s?to|p2p)\b/i, category: 'Transfers', confidence: 0.72 },
];

export function categorizeTransaction(params: {
  merchant: string;
  description: string;
  transactionType: TransactionType;
  categories: Category[];
  merchantRules: MerchantRule[];
}): CategorizationResult {
  const { merchant, description, transactionType, categories, merchantRules } = params;
  const combinedText = `${merchant} ${description}`.trim();

  // Priority 1: User-defined merchant rules (learned from previous corrections)
  const normalizedInputMerchant = merchant.trim().toLowerCase();
  for (const rule of merchantRules) {
    const pattern = rule.merchant_pattern.trim().toLowerCase();
    if (!pattern) continue;
    if (
      normalizedInputMerchant.includes(pattern) ||
      combinedText.toLowerCase().includes(pattern)
    ) {
      const cat =
        categories.find((c) => c.id === rule.category_id) ??
        findCategoryByName(categories, 'Other');
      return {
        category_id: cat.id,
        category_name: cat.name,
        confidence_score: 0.99,
        categorization_method: 'user_rule',
        needs_review: false,
        normalized_merchant: merchant || rule.merchant_pattern,
      };
    }
  }

  // Credit transactions check: Income vs Refunds/Transfers
  if (transactionType === 'credit') {
    if (/\b(salary|stipend|payroll|bonus|freelance|consulting|dividend|interest)\b/i.test(combinedText)) {
      const cat = findCategoryByName(categories, 'Income');
      return {
        category_id: cat.id,
        category_name: cat.name,
        confidence_score: 0.95,
        categorization_method: 'keyword',
        needs_review: false,
        normalized_merchant: merchant || 'Salary / Income',
      };
    }
    if (/\b(refund|cashback|reversal|rev)\b/i.test(combinedText)) {
      const cat = findCategoryByName(categories, 'Income');
      return {
        category_id: cat.id,
        category_name: cat.name,
        confidence_score: 0.85,
        categorization_method: 'keyword',
        needs_review: false,
        normalized_merchant: merchant || 'Refund / Cashback',
      };
    }
  }

  // Priority 2: Known Indian merchant catalog
  for (const entry of MERCHANT_CATALOG) {
    if (entry.pattern.test(combinedText)) {
      const cat = findCategoryByName(categories, entry.category);
      return {
        category_id: cat.id,
        category_name: cat.name,
        confidence_score: entry.confidence,
        categorization_method: 'merchant',
        needs_review: entry.confidence < 0.75,
        normalized_merchant: entry.merchant,
      };
    }
  }

  // Priority 3: Keyword matching
  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(combinedText)) {
      const cat = findCategoryByName(categories, rule.category);
      return {
        category_id: cat.id,
        category_name: cat.name,
        confidence_score: rule.confidence,
        categorization_method: 'keyword',
        needs_review: rule.confidence < 0.75,
        normalized_merchant: merchant || 'Merchant',
      };
    }
  }

  // Priority 4: Transaction description analysis (e.g. generic UPI/P2P/ATM/Credit)
  if (/\batm\b|\bcash\s?withdrawal\b/i.test(combinedText)) {
    const cat = findCategoryByName(categories, 'Transfers');
    return {
      category_id: cat.id,
      category_name: cat.name,
      confidence_score: 0.76,
      categorization_method: 'description',
      needs_review: false,
      normalized_merchant: 'ATM Cash Withdrawal',
    };
  }

  if (transactionType === 'credit') {
    const cat = findCategoryByName(categories, 'Income');
    return {
      category_id: cat.id,
      category_name: cat.name,
      confidence_score: 0.72,
      categorization_method: 'description',
      needs_review: true,
      normalized_merchant: merchant || 'Credit Received',
    };
  }

  if (/\bupi\b|\bvpa\b|@/i.test(combinedText)) {
    const cat = findCategoryByName(categories, 'Transfers');
    return {
      category_id: cat.id,
      category_name: cat.name,
      confidence_score: 0.58,
      categorization_method: 'description',
      needs_review: true,
      normalized_merchant: merchant || 'UPI Transfer',
    };
  }

  // Low confidence fallback -> Needs review
  const other = findCategoryByName(categories, 'Other');
  return {
    category_id: other.id,
    category_name: other.name,
    confidence_score: 0.42,
    categorization_method: 'description',
    needs_review: true,
    normalized_merchant: merchant || 'Unrecognized Merchant',
  };
}

