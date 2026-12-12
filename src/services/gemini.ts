import { GoogleGenAI, Type, type GenerateContentResponse } from '@google/genai';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Gemini AI is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
      }
    }
  }
  throw lastError;
}

function parseJsonResponse<T>(response: GenerateContentResponse, fallbackError: string): T {
  const text = (response.text ?? '').trim();
  if (!text) {
    throw new Error(fallbackError);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(fallbackError);
  }
}

export interface InvoiceExtractionResult {
  productName: string | null;
  brand: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;
  purchasePrice: number | null;
  invoiceNumber: string | null;
  sellerName: string | null;
  warrantyDurationMonths: number | null;
  warrantyExpiryDate: string | null;
  suggestedCategory: 'electronics' | 'appliances' | 'accessories' | 'vehicles' | 'others';
  missingFields: string[];
  extractionNotes: string;
}

export async function analyzeInvoiceFile(
  fileBuffer: Buffer,
  mimeType: string,
  fileName: string,
): Promise<InvoiceExtractionResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: fileBuffer.toString('base64'),
            },
          },
          {
            text: `Analyze this uploaded invoice/receipt file ("${fileName}") carefully.
Extract ONLY facts explicitly visible in the document.
CRITICAL RULES:
1. NEVER invent, guess, or fabricate missing fields (serial numbers, model numbers, warranty lengths, dates, prices, invoice numbers).
2. If a field is not clearly stated on the invoice, return null for that field and add its human-readable name to "missingFields".
3. Format dates strictly as YYYY-MM-DD if determinable; otherwise return null.
4. For warrantyDurationMonths, only return an integer if a warranty duration is explicitly stated on the document.
5. For warrantyExpiryDate, only return YYYY-MM-DD if explicitly stated OR directly calculable from an explicit purchase date + explicit warranty duration on the invoice.
6. Choose the closest suggestedCategory from: electronics, appliances, accessories, vehicles, others.`,
          },
        ],
      },
      config: {
        systemInstruction:
          'You are a meticulous invoice OCR and warranty extraction specialist. Accuracy and honesty are paramount: never hallucinate values absent from the source document.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            productName: { type: Type.STRING, nullable: true },
            brand: { type: Type.STRING, nullable: true },
            modelNumber: { type: Type.STRING, nullable: true },
            serialNumber: { type: Type.STRING, nullable: true },
            purchaseDate: { type: Type.STRING, nullable: true },
            purchasePrice: { type: Type.NUMBER, nullable: true },
            invoiceNumber: { type: Type.STRING, nullable: true },
            sellerName: { type: Type.STRING, nullable: true },
            warrantyDurationMonths: { type: Type.INTEGER, nullable: true },
            warrantyExpiryDate: { type: Type.STRING, nullable: true },
            suggestedCategory: { type: Type.STRING },
            missingFields: { type: Type.ARRAY, items: { type: Type.STRING } },
            extractionNotes: { type: Type.STRING },
          },
          required: ['suggestedCategory', 'missingFields', 'extractionNotes'],
        },
      },
    }),
  );

  const parsed = parseJsonResponse<InvoiceExtractionResult>(
    response,
    'Could not parse structured invoice data from Gemini response.',
  );

  const validCategories = ['electronics', 'appliances', 'accessories', 'vehicles', 'others'] as const;
  if (!validCategories.includes(parsed.suggestedCategory)) {
    parsed.suggestedCategory = 'others';
  }
  return parsed;
}

export interface RepairAssistantResult {
  possibleCauses: string[];
  safeTroubleshootingSteps: string[];
  safetyWarnings: string[];
  recommendedSolutions: string[];
  estimatedRepairCostRange: {
    min: number | null;
    max: number | null;
    currency: string;
    isUncertain: boolean;
    note: string;
  };
  warrantyEligibilityGuidance: string;
  professionalServiceRecommendation: string;
}

export async function runRepairAssistant(input: {
  product: {
    name: string;
    brand: string;
    modelNumber?: string | null;
    category: string;
    purchaseDate?: string | null;
    purchasePrice: number;
    warrantyStatus: string;
    warrantyExpiryDate?: string | null;
    condition: string;
  };
  repairHistory: { issueTitle: string; repairDate: string; cost: number; coveredByWarranty: boolean }[];
  issueDescription: string;
  currency: string;
}): Promise<RepairAssistantResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Product Context:
${JSON.stringify(input.product, null, 2)}

Past Repair History:
${JSON.stringify(input.repairHistory, null, 2)}

User-Reported Issue:
${input.issueDescription}

Currency: ${input.currency}

Provide a safe, practical diagnostic assessment.
SAFETY & HONESTY RULES:
- Never instruct the user to open high-voltage power supplies, tamper with lithium-ion battery packs, touch pressurized refrigerant lines, or perform unsafe DIY electrical/mechanical work.
- Clearly mark estimatedRepairCostRange.isUncertain = true whenever exact part/labor pricing cannot be confirmed, and provide null min/max if insufficient information exists.
- Give realistic warranty eligibility guidance based on the product's actual warrantyStatus and expiry date.`,
      config: {
        systemInstruction:
          'You are a certified consumer electronics, home appliance, and personal mobility diagnostic advisor prioritizing user safety, warranty preservation, and transparent cost uncertainty.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            possibleCauses: { type: Type.ARRAY, items: { type: Type.STRING } },
            safeTroubleshootingSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            safetyWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
            recommendedSolutions: { type: Type.ARRAY, items: { type: Type.STRING } },
            estimatedRepairCostRange: {
              type: Type.OBJECT,
              properties: {
                min: { type: Type.NUMBER, nullable: true },
                max: { type: Type.NUMBER, nullable: true },
                currency: { type: Type.STRING },
                isUncertain: { type: Type.BOOLEAN },
                note: { type: Type.STRING },
              },
              required: ['currency', 'isUncertain', 'note'],
            },
            warrantyEligibilityGuidance: { type: Type.STRING },
            professionalServiceRecommendation: { type: Type.STRING },
          },
          required: [
            'possibleCauses',
            'safeTroubleshootingSteps',
            'safetyWarnings',
            'recommendedSolutions',
            'estimatedRepairCostRange',
            'warrantyEligibilityGuidance',
            'professionalServiceRecommendation',
          ],
        },
      },
    }),
  );

  return parseJsonResponse<RepairAssistantResult>(
    response,
    'Could not generate repair assistant guidance.',
  );
}

export interface RepairVsReplaceResult {
  recommendation: 'repair' | 'replace' | 'claim_warranty';
  headline: string;
  estimatedSavings: number;
  repairTotalCost: number;
  replaceNetCost: number;
  annualizedRepairCost: number;
  annualizedReplaceCost: number;
  detailedReasoning: string;
  keyFactors: string[];
  caveats: string;
}

export async function runRepairVsReplaceAnalysis(input: {
  productName: string;
  brand: string;
  category: string;
  warrantyStatus: string;
  warrantyExpiryDate?: string | null;
  originalPurchasePrice: number;
  productAgeMonths: number;
  estimatedRepairCost: number;
  replacementCost: number;
  expectedRemainingLifespanMonths: number;
  previousRepairCount: number;
  previousRepairTotalCost: number;
  currency: string;
}): Promise<RepairVsReplaceResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Evaluate whether the user should repair, replace, or file a warranty claim for this product using the exact financial assumptions supplied below:
${JSON.stringify(input, null, 2)}

Rules:
- Use the user's exact numeric assumptions.
- If warrantyStatus is "active" or "expiring_soon" and the issue is typically covered by manufacturer warranty, recommend "claim_warranty" when appropriate and explain out-of-pocket savings.
- Calculate repairTotalCost, replaceNetCost, estimatedSavings (positive number representing estimated savings of choosing the recommended option over the alternative), annualizedRepairCost, and annualizedReplaceCost consistently with the numbers supplied.
- Provide clear, transparent reasoning and note key assumptions in caveats.`,
      config: {
        systemInstruction:
          'You are an objective lifecycle economics analyst helping consumers decide between repairing, replacing, or claiming warranty on owned products.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendation: { type: Type.STRING },
            headline: { type: Type.STRING },
            estimatedSavings: { type: Type.NUMBER },
            repairTotalCost: { type: Type.NUMBER },
            replaceNetCost: { type: Type.NUMBER },
            annualizedRepairCost: { type: Type.NUMBER },
            annualizedReplaceCost: { type: Type.NUMBER },
            detailedReasoning: { type: Type.STRING },
            keyFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
            caveats: { type: Type.STRING },
          },
          required: [
            'recommendation',
            'headline',
            'estimatedSavings',
            'repairTotalCost',
            'replaceNetCost',
            'annualizedRepairCost',
            'annualizedReplaceCost',
            'detailedReasoning',
            'keyFactors',
            'caveats',
          ],
        },
      },
    }),
  );

  const parsed = parseJsonResponse<RepairVsReplaceResult>(
    response,
    'Could not generate repair vs. replacement analysis.',
  );
  if (!['repair', 'replace', 'claim_warranty'].includes(parsed.recommendation)) {
    parsed.recommendation = 'repair';
  }
  return parsed;
}

export interface ResaleEstimateResult {
  estimatedMinPrice: number;
  estimatedMaxPrice: number;
  estimatedMidPrice: number;
  retentionPercent: number;
  estimateDisclaimer: string;
  valuationFactors: string[];
  sellingTips: string[];
  depreciationProjection: { yearLabel: string; estimatedValue: number }[];
}

export async function runResaleEstimator(input: {
  productName: string;
  brand: string;
  modelNumber?: string | null;
  category: string;
  purchasePrice: number;
  purchaseDate?: string | null;
  ageMonths: number;
  condition: string;
  warrantyStatus: string;
  repairCount: number;
  repairTotalCost: number;
  currency: string;
}): Promise<ResaleEstimateResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Estimate a realistic private-party resale value range for this owned product:
${JSON.stringify(input, null, 2)}

CRITICAL RULES:
- Do NOT fabricate live marketplace listings or claim to have fetched live eBay/retail prices.
- Clearly state in estimateDisclaimer that this is an AI-modeled depreciation estimate based on category, age, brand tier, condition, repair history, and remaining warranty—not a live market quote.
- Ensure estimatedMinPrice <= estimatedMidPrice <= estimatedMaxPrice <= purchasePrice.
- Provide a 5-point depreciationProjection array from Year 0 (Purchase) through Year 4 (Projected) in ${input.currency}.`,
      config: {
        systemInstruction:
          'You are a consumer asset valuation analyst who produces transparent, conservative resale range estimates and clearly discloses estimate methodology.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            estimatedMinPrice: { type: Type.NUMBER },
            estimatedMaxPrice: { type: Type.NUMBER },
            estimatedMidPrice: { type: Type.NUMBER },
            retentionPercent: { type: Type.NUMBER },
            estimateDisclaimer: { type: Type.STRING },
            valuationFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
            sellingTips: { type: Type.ARRAY, items: { type: Type.STRING } },
            depreciationProjection: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  yearLabel: { type: Type.STRING },
                  estimatedValue: { type: Type.NUMBER },
                },
                required: ['yearLabel', 'estimatedValue'],
              },
            },
          },
          required: [
            'estimatedMinPrice',
            'estimatedMaxPrice',
            'estimatedMidPrice',
            'retentionPercent',
            'estimateDisclaimer',
            'valuationFactors',
            'sellingTips',
            'depreciationProjection',
          ],
        },
      },
    }),
  );

  return parseJsonResponse<ResaleEstimateResult>(
    response,
    'Could not generate resale value estimate.',
  );
}

export interface WarrantyClaimDraft {
  subject: string;
  body: string;
  attachmentsChecklist: string[];
  missingInfoWarnings: string[];
}

export async function generateWarrantyClaimEmail(input: {
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  product: {
    name: string;
    brand: string;
    modelNumber?: string | null;
    serialNumber?: string | null;
    purchaseDate?: string | null;
    purchasePrice: number;
    invoiceNumber?: string | null;
    sellerName?: string | null;
    warrantyExpiryDate?: string | null;
    warrantyStatus: string;
  };
  issueDescription: string;
  requestedResolution: string;
}): Promise<WarrantyClaimDraft> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Draft a concise, formal, and persuasive manufacturer/seller warranty claim email using ONLY the verified product & customer details below:
${JSON.stringify(input, null, 2)}

Rules:
- Never fabricate missing invoice numbers, serial numbers, or purchase dates. If any important detail is missing (null/empty), use a clear bracketed placeholder like [Insert Serial Number] in the body AND list it in missingInfoWarnings.
- Include a practical attachmentsChecklist (e.g. copy of invoice, photo of serial label, short description/photo of fault).
- Keep tone courteous, professional, and clear.`,
      config: {
        systemInstruction:
          'You draft formal consumer warranty claim correspondence. Never invent factual details not present in the user record.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            body: { type: Type.STRING },
            attachmentsChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingInfoWarnings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['subject', 'body', 'attachmentsChecklist', 'missingInfoWarnings'],
        },
      },
    }),
  );

  return parseJsonResponse<WarrantyClaimDraft>(
    response,
    'Could not draft warranty claim email.',
  );
}

export interface MaintenanceSuggestionResult {
  suggestions: {
    title: string;
    recommendedInterval: string;
    suggestedDaysFromNow: number;
    priority: 'high' | 'medium' | 'low';
    estimatedCostNote: string;
    rationale: string;
  }[];
}

export async function generateMaintenanceSuggestions(input: {
  productName: string;
  brand: string;
  category: string;
  purchaseDate?: string | null;
  condition: string;
  existingMaintenanceTitles: string[];
}): Promise<MaintenanceSuggestionResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Suggest 3 to 4 practical preventive maintenance tasks for this product:
${JSON.stringify(input, null, 2)}

Avoid duplicating tasks already listed in existingMaintenanceTitles. Keep suggestions safe, realistic, and specific to the product category.`,
      config: {
        systemInstruction:
          'You are a product care and preventive maintenance advisor helping owners extend product lifespan safely.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  recommendedInterval: { type: Type.STRING },
                  suggestedDaysFromNow: { type: Type.INTEGER },
                  priority: { type: Type.STRING },
                  estimatedCostNote: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: [
                  'title',
                  'recommendedInterval',
                  'suggestedDaysFromNow',
                  'priority',
                  'estimatedCostNote',
                  'rationale',
                ],
              },
            },
          },
          required: ['suggestions'],
        },
      },
    }),
  );

  return parseJsonResponse<MaintenanceSuggestionResult>(
    response,
    'Could not generate maintenance suggestions.',
  );
}

export interface EwasteGuidanceResult {
  disposalSummary: string;
  hazardousMaterials: string[];
  dataWipeAndPrepSteps: string[];
  recyclingInstructions: string[];
  donationAndReuseOptions: string[];
  authorizedCenterGuidance: string;
  locationDataDisclaimer: string;
}

export async function generateEwasteGuidance(input: {
  productName: string;
  brand: string;
  category: string;
  condition: string;
  userLocation?: string | null;
}): Promise<EwasteGuidanceResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Provide environmentally responsible end-of-life, recycling, and donation guidance for this product:
${JSON.stringify(input, null, 2)}

CRITICAL RULES:
- Do NOT invent fake street addresses, phone numbers, or unverified local drop-off centers.
- In authorizedCenterGuidance, explain the official national/regional certification standards and manufacturer take-back programs relevant to the user's region (e.g., R2 / e-Stewards / Earth911 in the US, CPCB-authorized recyclers in India, WEEE points in EU/UK) and how to look up verified local centers.
- Always state honestly in locationDataDisclaimer that live local directory verification is not connected and users should confirm drop-off hours with official registries or manufacturer take-back portals.`,
      config: {
        systemInstruction:
          'You are an environmental sustainability and certified e-waste compliance specialist. Never fabricate local facility addresses.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            disposalSummary: { type: Type.STRING },
            hazardousMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
            dataWipeAndPrepSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            recyclingInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
            donationAndReuseOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
            authorizedCenterGuidance: { type: Type.STRING },
            locationDataDisclaimer: { type: Type.STRING },
          },
          required: [
            'disposalSummary',
            'hazardousMaterials',
            'dataWipeAndPrepSteps',
            'recyclingInstructions',
            'donationAndReuseOptions',
            'authorizedCenterGuidance',
            'locationDataDisclaimer',
          ],
        },
      },
    }),
  );

  return parseJsonResponse<EwasteGuidanceResult>(
    response,
    'Could not generate e-waste guidance.',
  );
}

export interface PortfolioInsightItem {
  title: string;
  summary: string;
  category: 'warranty' | 'maintenance' | 'financial' | 'data_completeness' | 'lifecycle';
  severity: 'urgent' | 'recommended' | 'info';
  productId: number | null;
  productName: string | null;
  suggestedAction: string;
}

export interface PortfolioInsightsResult {
  portfolioSummary: string;
  insights: PortfolioInsightItem[];
}

export async function generatePortfolioInsights(input: {
  todayIso: string;
  currency: string;
  products: {
    id: number;
    name: string;
    brand: string;
    category: string;
    purchaseDate?: string | null;
    purchasePrice: number;
    warrantyStatus: string;
    warrantyExpiryDate?: string | null;
    daysRemaining: number | null;
    condition: string;
    repairCount: number;
    repairSpend: number;
    upcomingMaintenanceCount: number;
  }[];
  upcomingMaintenance: {
    productId: number;
    productName: string;
    title: string;
    scheduledDate: string;
    status: string;
  }[];
}): Promise<PortfolioInsightsResult> {
  const ai = getGeminiClient();

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: `Analyze this user's ACTUAL stored product portfolio as of ${input.todayIso} and produce 4 to 7 specific, actionable insights:
${JSON.stringify(input, null, 2)}

RULES:
- Every insight MUST reference actual products, dates, counts, or amounts from the JSON above. Never invent products or events not in the data.
- Prioritize: (1) warranties expiring within 30 days, (2) overdue or upcoming maintenance, (3) products with missing warranty information ("unknown"), (4) high repair-spend-to-price ratios where repair-vs-replace evaluation makes sense, and (5) portfolio protection opportunities.
- Set productId to the exact numeric product id if the insight targets a specific product, or null for portfolio-wide insights.`,
      config: {
        systemInstruction:
          'You are a personal product lifecycle advisor generating grounded, specific insights strictly from stored user records.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            portfolioSummary: { type: Type.STRING },
            insights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  category: { type: Type.STRING },
                  severity: { type: Type.STRING },
                  productId: { type: Type.INTEGER, nullable: true },
                  productName: { type: Type.STRING, nullable: true },
                  suggestedAction: { type: Type.STRING },
                },
                required: ['title', 'summary', 'category', 'severity', 'suggestedAction'],
              },
            },
          },
          required: ['portfolioSummary', 'insights'],
        },
      },
    }),
  );

  return parseJsonResponse<PortfolioInsightsResult>(
    response,
    'Could not generate portfolio insights.',
  );
}
