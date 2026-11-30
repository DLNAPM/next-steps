import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { AdvisorVisualData } from '../types/advisor';

const ADVISOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    answerMarkdown: {
      type: Type.STRING,
      description:
        'Clear, empathetic, professional financial planning explanation in Markdown. Reference the generated charts and tables directly so the user understands how the visuals support your explanation.',
    },
    visualData: {
      type: Type.OBJECT,
      description:
        'Colorful, meaningful visual analytics (KPI metrics, charts, and structured tables) derived accurately from the user financial records and scenario calculations to visually explain the answer.',
      properties: {
        summaryHeadline: {
          type: Type.STRING,
          description: 'Concise 4-8 word title summarizing the visual breakdown.',
        },
        metrics: {
          type: Type.ARRAY,
          description: '2 to 4 headline financial metrics quantifying the answer.',
          items: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING, description: 'Short metric label, e.g., Total Net Worth' },
              value: { type: Type.STRING, description: 'Formatted metric figure, e.g., $845,200 or 24.5%' },
              subtext: { type: Type.STRING, description: 'Brief 3-7 word context' },
              tone: {
                type: Type.STRING,
                description: 'Color tone: emerald, indigo, sky, amber, rose, or violet',
              },
            },
            required: ['label', 'value', 'tone'],
          },
        },
        charts: {
          type: Type.ARRAY,
          description:
            '1 to 2 distinct, high-value charts that visualize the numbers in the user request (e.g., asset allocation donut, assets vs debts bar, stock performance horizontalBar, multi-year wealth/debt payoff area or line chart, stackedBar breakdown).',
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: 'Unique short slug id for the chart' },
              title: { type: Type.STRING, description: 'Clear chart title' },
              subtitle: { type: Type.STRING, description: 'Brief explanatory subtitle or unit context' },
              chartType: {
                type: Type.STRING,
                description: 'One of: bar, horizontalBar, pie, donut, area, line, stackedBar',
              },
              valueFormat: {
                type: Type.STRING,
                description: 'One of: currency, percent, number, years',
              },
              series: {
                type: Type.ARRAY,
                description:
                  'Series definitions. For single-series charts (pie, donut, single bar), use one item with dataKey "value". For multi-series comparisons or projections, use dataKey "series1", "series2", and optionally "series3".',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dataKey: {
                      type: Type.STRING,
                      description: 'Must be one of: value, series1, series2, series3',
                    },
                    label: { type: Type.STRING, description: 'Human-readable series legend name' },
                    color: {
                      type: Type.STRING,
                      description:
                        'Vibrant hex color such as #4f46e5, #10b981, #0ea5e9, #f59e0b, #f43f5e, #8b5cf6, #14b8a6',
                    },
                  },
                  required: ['dataKey', 'label', 'color'],
                },
              },
              data: {
                type: Type.ARRAY,
                description:
                  'Data points for the chart (3 to 10 points). Populate the numeric keys matching series[].dataKey.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: 'Category, account, ticker, or time period label' },
                    value: { type: Type.NUMBER, description: 'Primary numeric value (plain number, no symbols)' },
                    series1: { type: Type.NUMBER, description: 'Numeric value for series1' },
                    series2: { type: Type.NUMBER, description: 'Numeric value for series2' },
                    series3: { type: Type.NUMBER, description: 'Numeric value for series3' },
                  },
                  required: ['name'],
                },
              },
              insight: {
                type: Type.STRING,
                description: 'One clear sentence highlighting the key takeaway shown by this chart.',
              },
            },
            required: ['id', 'title', 'chartType', 'valueFormat', 'series', 'data', 'insight'],
          },
        },
        tables: {
          type: Type.ARRAY,
          description:
            '1 to 2 colorful structured financial tables summarizing accounts, breakdowns, projections, or scenario comparisons with clear totals.',
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: 'Unique short slug id for the table' },
              title: { type: Type.STRING, description: 'Clear table title' },
              subtitle: { type: Type.STRING, description: 'Short context for the table' },
              accentColor: {
                type: Type.STRING,
                description: 'Header theme color: indigo, emerald, sky, amber, rose, or violet',
              },
              columns: {
                type: Type.ARRAY,
                description: 'Column definitions (3 to 6 columns)',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    label: { type: Type.STRING, description: 'Column header label' },
                    align: { type: Type.STRING, description: 'One of: left, right, center' },
                  },
                  required: ['label', 'align'],
                },
              },
              rows: {
                type: Type.ARRAY,
                description: 'Table rows. Every row cells array MUST have exact length equal to columns.length.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    cells: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: 'Formatted cell strings matching columns order (e.g., "$250,000", "+12.4%")',
                    },
                    highlight: {
                      type: Type.STRING,
                      description: 'Row semantic highlight: none, positive, warning, negative, or total',
                    },
                  },
                  required: ['cells', 'highlight'],
                },
              },
              footnote: {
                type: Type.STRING,
                description: 'Optional brief note explaining assumptions or calculations.',
              },
            },
            required: ['id', 'title', 'accentColor', 'columns', 'rows'],
          },
        },
      },
      required: ['summaryHeadline', 'metrics', 'charts', 'tables'],
    },
  },
  required: ['answerMarkdown', 'visualData'],
};

export interface AdvisorChatResult {
  text: string;
  visualData?: AdvisorVisualData;
}

export async function generateAdvisorAnalysis(params: {
  messages: { role: 'user' | 'model'; text: string }[];
  userMessage: string;
  records: unknown[];
}): Promise<AdvisorChatResult> {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    import.meta.env.VITE_GEMINI_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    throw new Error(
      'Gemini API key is not configured. Please set GEMINI_API_KEY (or VITE_GEMINI_API_KEY) in your hosting environment variables and rebuild.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const contextData = JSON.stringify(params.records ?? [], null, 2);

  const systemInstruction = `You are an expert Family Financial Planner and Estate Planning Advisor.
You are helping a user understand their personal and family financial records, model scenarios, and make informed decisions.

Here is the user's current financial data in JSON format:
${contextData}

CRITICAL INSTRUCTIONS FOR YOUR RESPONSE:
1. Answer the user's question thoroughly, empathetically, and accurately in "answerMarkdown" using their exact records. Do not give formal legal or tax advice; provide clear educational guidance grounded in standard financial planning principles.
2. ALWAYS populate "visualData" with colorful, meaningful graphs and tables that directly explain and reinforce the exact output of the user's request:
   - "metrics": Provide 2 to 4 crisp headline figures (e.g., Total Assets, Total Liabilities, Net Worth, Coverage Ratio, Projected Value) with appropriate tones ("emerald" for positive/assets, "rose" for debts/risks, "indigo"/"sky" for net/neutral, "amber" for caution/tax/liquidity, "violet" for estate/projections).
   - "charts": Provide 1 to 2 high-impact charts that illuminate the user's specific question:
     * Use "donut" or "pie" for allocation/composition (e.g., Asset Mix, Estate Distribution, Debt Breakdown, Portfolio Weights) with single series dataKey "value".
     * Use "bar" or "horizontalBar" for item-by-item comparisons (e.g., Assets vs. Liabilities, Stock Gains/Losses, Insurance Coverage vs. Debts).
     * Use "area" or "line" for multi-year projections or payoff timelines (e.g., 5/10/20-year Net Worth Scenarios: Conservative / Moderate / Growth using series1, series2, series3).
     * Use "stackedBar" for multi-part comparisons (e.g., Personal vs. Business holdings, Liquid vs. Illiquid estate value).
     * Use vibrant distinct hex colors (#4f46e5, #10b981, #0ea5e9, #f59e0b, #f43f5e, #8b5cf6, #14b8a6) and real numeric values computed from the user's records (or clearly labeled modeled assumptions when the user asks a hypothetical scenario or has sparse records).
   - "tables": Provide 1 to 2 crisp, well-organized financial tables with 3 to 6 columns, right-aligned numeric columns, formatted currency/percent strings, semantic row highlights ("positive", "warning", "negative", "total"), and an explanatory footnote when modeling assumptions.
3. Ensure every row in every table has the exact same number of cells as columns. Ensure all chart numbers are plain JSON numbers (no "$" or "%" inside numeric fields).`;

  const history = params.messages.slice(-12).map((m) => ({
    role: m.role === 'user' ? 'user' : 'model',
    parts: [{ text: String(m.text ?? '') }],
  }));

  const contents = [
    ...history,
    {
      role: 'user',
      parts: [{ text: params.userMessage.trim() }],
    },
  ];

  let response: any = null;
  let lastError: any = null;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: ADVISOR_RESPONSE_SCHEMA,
        },
      });
      lastError = null;
      break;
    } catch (err: any) {
      lastError = err;
      const errStatus = Number(err?.status) || 0;
      const errMsg = String(err?.message || '');
      const isTransient =
        errStatus === 503 ||
        errStatus === 500 ||
        errStatus === 504 ||
        errMsg.includes('UNAVAILABLE') ||
        errMsg.includes('high demand');

      if (isTransient && attempt < maxAttempts) {
        const delayMs = attempt * 1200;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      break;
    }
  }

  if (lastError) {
    const status = Number(lastError?.status) || 0;
    const message = String(lastError?.message || '');
    if (status === 403 || message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      throw new Error('Unable to authorize the AI request. Please verify your Gemini API key.');
    }
    if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
      throw new Error('AI advisor rate limit reached. Please wait a moment and try again.');
    }
    if (status === 503 || message.includes('UNAVAILABLE')) {
      throw new Error('The AI Advisor is temporarily experiencing high demand. Please try again in a few seconds.');
    }
    throw new Error('Sorry, I encountered an error while generating your financial analysis. Please try again.');
  }

  const rawText = (response?.text ?? '').trim();
  if (!rawText) {
    throw new Error('No response received from the AI.');
  }

  try {
    const parsed = JSON.parse(rawText) as {
      answerMarkdown?: string;
      visualData?: AdvisorVisualData;
    };
    return {
      text: parsed.answerMarkdown || rawText,
      visualData: parsed.visualData,
    };
  } catch {
    return {
      text: rawText,
      visualData: undefined,
    };
  }
}
