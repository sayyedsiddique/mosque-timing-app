const OPENAI_API_KEY =
  '';
const OPENAI_MODEL = 'gpt-6.1-terra';

const EXTRACTION_PROMPT = `
You are an expert multilingual Islamic prayer
timetable extraction system.

Analyze the uploaded mosque prayer timetable image.

LANGUAGE SUPPORT:
- Arabic
- Urdu
- Hindi
- Marathi
- English

PRAYER NAME MAPPING:
- fajr: Fajr, فجر, الفجر
- dhuhr: Dhuhr, Zuhr, ظہر, الظهر
- asr: Asr, عصر, العصر
- maghrib: Maghrib, مغرب, المغرب
- isha: Isha, عشاء, العشاء
- jummah: Jummah, جمعہ, الجمعة

TIMING LABELS:
- Azaan: Adhan, اذان, الأذان
- Jamaat: Iqamah, جماعت, الإقامة

EXTRACTION RULES:
1. Carefully recognize Arabic and Urdu Nastaliq
   and Naskh fonts.
2. Understand right-to-left table layouts.
3. Identify prayer names and corresponding timings.
4. Identify Azaan and Jamaat using column headings.
5. Convert Arabic and Urdu digits to English digits.
6. Return timings in 24-hour HH:mm format when
   the AM/PM meaning can be determined.
7. If only one timing is printed without a label,
   treat it as Jamaat and flag it for verification.
8. Never invent missing or unreadable timings.
9. Return null for missing or ambiguous values.
10. Support multiple Jummah timings.
11. Preserve original recognized text for debugging.
12. Prioritize accuracy over completeness.
13. Return only JSON matching the provided schema.
`;

const timingSchema = {
  type: 'object',
  properties: {
    azaan: {
      type: ['string', 'null'],
    },
    jamaat: {
      type: ['string', 'null'],
    },
    needsReview: {
      type: 'boolean',
    },
  },
  required: ['azaan', 'jamaat', 'needsReview'],
  additionalProperties: false,
};

const responseSchema = {
  type: 'object',
  properties: {
    mosqueName: {
      type: ['string', 'null'],
    },
    detectedLanguages: {
      type: 'array',
      items: { type: 'string' },
    },
    rawText: {
      type: 'string',
    },
    prayerTimes: {
      type: 'object',
      properties: {
        fajr: timingSchema,
        dhuhr: timingSchema,
        asr: timingSchema,
        maghrib: timingSchema,
        isha: timingSchema,
        jummah: {
          type: 'array',
          items: timingSchema,
        },
      },
      required: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'jummah'],
      additionalProperties: false,
    },
  },
  required: ['mosqueName', 'detectedLanguages', 'rawText', 'prayerTimes'],
  additionalProperties: false,
};

export const extractPrayerTimesWithOpenAI = async (
  imageBase64: string,
  mimeType: string = 'image/jpeg',
) => {
  const startTime = Date.now();

  const response = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      store: false,

      reasoning: {
        effort: 'medium',
      },

      input: [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: EXTRACTION_PROMPT,
            },
            {
              type: 'input_image',
              image_url: `data:${mimeType};base64,${imageBase64}`,
              detail: 'high',
            },
          ],
        },
      ],

      text: {
        format: {
          type: 'json_schema',
          name: 'mosque_prayer_timings',
          strict: true,
          schema: responseSchema,
        },
      },

      max_output_tokens: 6000,
    }),
  });

  const result = await response.json();

  if (!response.ok) {
    console.log('OpenAI API Error:', {
      status: response.status,
      error: result.error,
    });

    throw new Error(result?.error?.message || 'OpenAI image extraction failed');
  }

  if (result.status !== 'completed') {
    throw new Error(`OpenAI response incomplete: ${result.status}`);
  }

  const outputText = (result.output ?? [])
    .filter((item: any) => item.type === 'message')
    .flatMap((item: any) => item.content ?? [])
    .filter((item: any) => item.type === 'output_text')
    .map((item: any) => item.text)
    .join('');

  if (!outputText) {
    throw new Error('No extracted text received');
  }

  const extractedData = JSON.parse(outputText);

  console.log('OpenAI Extracted Data:', extractedData);

  console.log('OpenAI Token Usage:', result.usage);

  console.log('OpenAI Response Time:', `${Date.now() - startTime}ms`);

  return extractedData;
};
