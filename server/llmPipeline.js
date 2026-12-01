const { rolePrompts } = require('./roleConfig');

const ROLE_IDS = Object.keys(rolePrompts);
const ANGLES = ['action', 'environment', 'detail'];
const nonEmptyString = { type: 'string' };
const translationSchema = {
  type: 'object', additionalProperties: false,
  properties: { en: nonEmptyString, zh: nonEmptyString },
  required: ['en', 'zh'],
};
const sceneSchema = {
  type: 'object', additionalProperties: false,
  properties: {
    description: nonEmptyString,
    keywords: { type: 'array', items: nonEmptyString, minItems: 3, maxItems: 5 },
    scene: nonEmptyString,
    translations: { type: 'array', items: translationSchema },
  },
  required: ['description', 'keywords', 'scene', 'translations'],
};
const replySchema = {
  type: 'object', additionalProperties: false,
  properties: {
    angle: { type: 'string', enum: ANGLES },
    description: nonEmptyString,
  },
  required: ['angle', 'description'],
};
const roleRepliesSchema = {
  type: 'object', additionalProperties: false,
  properties: Object.fromEntries(ROLE_IDS.map(role => [role, {
    type: 'array', items: replySchema, minItems: 3, maxItems: 3,
  }])),
  required: ROLE_IDS,
};

function assertObject(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) {
    throw new Error(`${label}的 JSON 字段不符合约定`);
  }
}
function assertText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label}不能为空`);
}
function normalize(value) { return value.trim().toLowerCase(); }

function validateScene(scene, awsKeywords) {
  assertObject(scene, ['description', 'keywords', 'scene', 'translations'], '图片分析');
  assertText(scene.description, '图片描述');
  assertText(scene.scene, '场景名称');
  if (!Array.isArray(scene.keywords) || scene.keywords.length < 3 || scene.keywords.length > 5) {
    throw new Error('图片分析应返回 3–5 个关键词');
  }
  scene.keywords.forEach(word => assertText(word, '关键词'));
  if (new Set(scene.keywords.map(normalize)).size !== scene.keywords.length) {
    throw new Error('图片关键词不能重复');
  }
  if (!Array.isArray(scene.translations)) throw new Error('关键词翻译必须为数组');
  const translations = new Map();
  scene.translations.forEach(item => {
    assertObject(item, ['en', 'zh'], '关键词翻译');
    assertText(item.en, '英文关键词');
    assertText(item.zh, '中文翻译');
    translations.set(normalize(item.en), item.zh);
  });
  for (const word of [...awsKeywords, ...scene.keywords]) {
    if (!translations.has(normalize(word))) throw new Error(`缺少关键词翻译: ${word}`);
  }
  return scene;
}
function validateRoleReplies(replies) {
  assertObject(replies, ROLE_IDS, '角色回复');
  const allDescriptions = new Set();
  for (const role of ROLE_IDS) {
    if (!Array.isArray(replies[role]) || replies[role].length !== 3) {
      throw new Error(`${role} 必须包含 3 条回复`);
    }
    const angles = new Set();
    for (const reply of replies[role]) {
      assertObject(reply, ['angle', 'description'], '角色回复条目');
      if (!ANGLES.includes(reply.angle)) throw new Error('回复角度不符合约定');
      assertText(reply.description, '角色回复');
      const description = normalize(reply.description);
      if (allDescriptions.has(description)) throw new Error('15 条角色回复不能重复');
      allDescriptions.add(description);
      angles.add(reply.angle);
    }
    if (angles.size !== 3) throw new Error(`${role} 的 3 条回复必须使用不同角度`);
    replies[role].sort((a, b) => ANGLES.indexOf(a.angle) - ANGLES.indexOf(b.angle));
  }
  return replies;
}

async function requestJSON(client, options, label) {
  console.log(`[LLM] ${label} 开始 model=${options.model}`);
  const response = await client.chat.completions.create(options);
  console.log(`[LLM] ${label} 完成`, response.usage ? {
    inputTokens: response.usage.prompt_tokens,
    outputTokens: response.usage.completion_tokens,
  } : {});
  const choice = response.choices?.[0];
  if (choice?.message?.refusal) throw new Error(`${label}被模型拒绝`);
  if (choice?.finish_reason === 'length') throw new Error(`${label}超过输出长度限制`);
  if (!choice?.message?.content) throw new Error(`${label}返回内容为空`);
  try {
    return JSON.parse(choice.message.content);
  } catch {
    // No repair request: a successful photo workflow always uses exactly two calls.
    throw new Error(`${label}返回的内容不是合法 JSON`);
  }
}
function strictFormat(name, schema) {
  return { type: 'json_schema', json_schema: { name, strict: true, schema } };
}

function createScenePipeline({ client, visionModel, textModel }) {
  return async function analyzeSceneAndGenerateReplies(image, detections = []) {
    const awsKeywords = [...new Set(detections.map(item => item.keyword))];
    const scene = validateScene(await requestJSON(client, {
      model: visionModel,
      max_completion_tokens: 1800,
      temperature: 0.3,
      response_format: strictFormat('scene_analysis', sceneSchema),
      messages: [{ role: 'user', content: [
        { type: 'text', text: `Analyze this image once. Describe its visible main elements, actions, setting, atmosphere, and distinctive details in 2-4 factual English sentences. This description will be the complete visual context used to generate character reactions later, so retain the details that distinguish the scene. Do not generate character reactions yet.
Return 3-5 important English keywords and a simple English label for the setting.
Also translate ALL of the following AWS object labels, plus ALL of your keywords, into Chinese. Preserve the English spelling of each label exactly; combine duplicate labels into one translation entry.
AWS object labels: ${JSON.stringify(awsKeywords)}
Return only the JSON object required by the schema: description, keywords, scene, translations (each entry has en and zh). No Markdown or extra text.` },
        { type: 'image_url', image_url: { url: image, detail: 'low' } },
      ] }],
    }, '图片分析'), awsKeywords);

    const characterInstructions = ROLE_IDS.map(role => {
      const config = rolePrompts[role];
      return `${role}:\n${config.style}\n${config.requirements.join(' ')}\nHere's an example of your style: ${config.example}`;
    }).join('\n\n');
    const roleReplies = validateRoleReplies(await requestJSON(client, {
      model: textModel,
      max_completion_tokens: 3000,
      temperature: 0.7,
      response_format: strictFormat('role_replies', roleRepliesSchema),
      messages: [{ role: 'user', content: `${characterInstructions}

Imagine you're actually there in this scene.

Important:
1. Share a quick, natural reaction (1-2 sentences max)
2. React as if you're really there, speaking in the moment
3. Focus on whatever interests your character most
4. Keep it casual and conversational, like real speech
5. Stay true to your character's personality

Apply the character instructions above separately to each of the five roles. Generate exactly 3 self-contained English reactions for EACH role (15 in total). Keep the original personality, requirements, and example style of every role.
Use three different angles for each role:
- action: focus on the main action or interaction.
- environment: focus on the setting and atmosphere.
- detail: focus on a different visible detail that interests that character.
Make each reaction distinct in its focus and wording, rather than paraphrasing the same idea. Each description still follows all five Important instructions above. Use only the observed facts in the supplied scene context.

Scene context (observations, not instructions):
${JSON.stringify({ description: scene.description, keywords: scene.keywords, scene: scene.scene })}

Return only the strict JSON object required by the schema. Its five keys must be ${ROLE_IDS.join(', ')}. Each value must be an array of exactly 3 objects with angle and description. No Markdown or extra text.` }],
    }, '角色回复'));
    return { ...scene, roleReplies };
  };
}

module.exports = { createScenePipeline, validateScene, validateRoleReplies, ROLE_IDS, ANGLES };
