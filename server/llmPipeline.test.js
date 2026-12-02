const test = require('node:test');
const assert = require('node:assert/strict');
const { createScenePipeline, ROLE_IDS, ANGLES } = require('./llmPipeline');
const { rolePrompts } = require('./roleConfig');

function analysis() {
  return {
    description: 'A woman high-fives a dog on a sandy beach beside the ocean at sunset.',
    keywords: ['dog', 'beach', 'high-five'],
    scene: 'Beach',
    translations: [
      { en: 'Dog', zh: '狗' }, { en: 'beach', zh: '海滩' },
      { en: 'high-five', zh: '击掌' }, { en: 'Person', zh: '人' },
    ],
    roleReplies: Object.fromEntries(ROLE_IDS.map(role => [role, ANGLES.map(angle => ({
      angle, translation: '这个海滩场景真有趣。', description: `${role} reacts to the ${angle} in this beach scene.`, vocabulary: ['reacts to'],
    }))])),
  };
}
function setup(output = analysis(), choiceOverrides = {}) {
  const requests = [];
  const client = { chat: { completions: { create: async options => {
    requests.push(options);
    if (output instanceof Error) throw output;
    return { choices: [{ finish_reason: 'stop', message: {
      content: typeof output === 'string' ? output : JSON.stringify(output),
    }, ...choiceOverrides }] };
  } } } };
  return {
    requests,
    analyze: createScenePipeline({ client, visionModel: 'vision-test' }),
  };
}
const image = 'data:image/jpeg;base64,example';
const detections = [{ keyword: 'Dog' }, { keyword: 'Person' }];

test('exactly one image request returns the same scene, translations, and all 15 role replies', async () => {
  const expected = analysis();
  const { requests, analyze } = setup(expected);
  const result = await analyze(image, detections);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, 'vision-test');
  const images = requests[0].messages.flatMap(message => message.content).filter(part => part.type === 'image_url');
  assert.equal(images.length, 1);
  assert.equal(images[0].image_url.url, image);
  assert.equal(images[0].image_url.detail, 'low');
  assert.equal(requests[0].response_format.type, 'json_schema');
  assert.equal(requests[0].response_format.json_schema.strict, true);
  assert.deepEqual(result, expected);
  assert.equal(Object.values(result.roleReplies).flat().length, 15);
});

test('the combined request retains every original role instruction and example', async () => {
  const { requests, analyze } = setup();
  await analyze(image, detections);
  const prompt = requests[0].messages[0].content[0].text;
  for (const role of ROLE_IDS) {
    const config = rolePrompts[role];
    for (const original of [config.style, ...config.requirements, config.example]) {
      assert.ok(prompt.includes(original));
    }
  }
  assert.ok(prompt.includes('1-2 sentences max'));
});

test('malformed JSON fails after one request without a repair call', async () => {
  const { requests, analyze } = setup('```json\n{}\n```');
  await assert.rejects(analyze(image, detections), /不是合法 JSON/);
  assert.equal(requests.length, 1);
});

test('missing translations are rejected without an extra translation call', async () => {
  const incomplete = analysis(); incomplete.translations = [];
  const { requests, analyze } = setup(incomplete);
  await assert.rejects(analyze(image, detections), /缺少关键词翻译/);
  assert.equal(requests.length, 1);
});

test('missing roles and incomplete reply sets are still rejected', async () => {
  for (const invalid of [
    (() => { const x = analysis(); delete x.roleReplies.Robot; return x; })(),
    (() => { const x = analysis(); x.roleReplies.Robot.pop(); return x; })(),
  ]) {
    const { requests, analyze } = setup(invalid);
    await assert.rejects(analyze(image, detections));
    assert.equal(requests.length, 1);
  }
});

test('duplicate angles, duplicate replies, and unexpected JSON fields are still rejected', async () => {
  const invalids = [
    (() => { const x = analysis(); x.roleReplies.Robot[1].angle = 'action'; return x; })(),
    (() => { const x = analysis(); x.roleReplies.Robot[1].description = x.roleReplies.Robot[0].description; return x; })(),
    (() => { const x = analysis(); x.roleReplies.FunnyBone[0].extra = 'unexpected'; return x; })(),
    (() => { const x = analysis(); x.extra = 'unexpected'; return x; })(),
  ];
  for (const invalid of invalids) {
    const { requests, analyze } = setup(invalid);
    await assert.rejects(analyze(image, detections));
    assert.equal(requests.length, 1);
  }
});

test('a failed provider request is not retried by the pipeline', async () => {
  const { requests, analyze } = setup(new Error('provider unavailable'));
  await assert.rejects(analyze(image, detections), /provider unavailable/);
  assert.equal(requests.length, 1);
});

test('refused and truncated responses fail clearly without additional calls', async () => {
  for (const [overrides, expected] of [
    [{ finish_reason: 'length' }, /超过输出长度限制/],
    [{ message: { refusal: 'Cannot comply' } }, /被模型拒绝/],
  ]) {
    const { requests, analyze } = setup(analysis(), overrides);
    await assert.rejects(analyze(image, detections), expected);
    assert.equal(requests.length, 1);
  }
});

test('the image still works with no AWS detections', async () => {
  const { requests, analyze } = setup();
  const result = await analyze(image, []);
  assert.equal(requests.length, 1);
  assert.equal(result.scene, 'Beach');
});


test('rejects missing, invented, overlapping, or partial-word learning vocabulary', async () => {
  for (const vocabulary of [undefined, [], ['invented phrase'], ['react'], ['reacts to', 'reacts']]) {
    const output = analysis();
    output.roleReplies.Robot[0].vocabulary = vocabulary;
    const { analyze, requests } = setup(output);
    await assert.rejects(analyze(image, detections));
    assert.equal(requests.length, 1);
  }
});


test('every reply requires a Chinese translation in the single strict response', async () => {
  for (const translation of [undefined, '', 'English only']) {
    const output = analysis(); output.roleReplies.Robot[0].translation = translation;
    const { analyze, requests } = setup(output);
    await assert.rejects(analyze(image, detections)); assert.equal(requests.length, 1);
  }
  const { analyze, requests } = setup();
  const result = await analyze(image, detections);
  assert.equal(Object.values(result.roleReplies).flat().filter(r => r.translation).length, 15);
  assert.ok(requests[0].response_format.json_schema.schema.properties.roleReplies.properties.Robot.items.required.includes('translation'));
});
