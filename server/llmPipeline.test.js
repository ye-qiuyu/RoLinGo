const test = require('node:test');
const assert = require('node:assert/strict');
const { createScenePipeline, ROLE_IDS, ANGLES } = require('./llmPipeline');
const { rolePrompts } = require('./roleConfig');

function scene() {
  return {
    description: 'A woman high-fives a dog on a sandy beach beside the ocean at sunset.',
    keywords: ['dog', 'beach', 'high-five'],
    scene: 'Beach',
    translations: [
      { en: 'Dog', zh: '狗' }, { en: 'beach', zh: '海滩' },
      { en: 'high-five', zh: '击掌' }, { en: 'Person', zh: '人' },
    ],
  };
}
function replies() {
  return Object.fromEntries(ROLE_IDS.map(role => [role, ANGLES.map(angle => ({
    angle, description: `${role} reacts to the ${angle} in this beach scene.`,
  }))]));
}
function setup(outputs = [scene(), replies()]) {
  const requests = [];
  const client = { chat: { completions: { create: async options => {
    requests.push(options);
    const output = outputs[requests.length - 1];
    if (output instanceof Error) throw output;
    return { choices: [{ finish_reason: 'stop', message: {
      content: typeof output === 'string' ? output : JSON.stringify(output),
    } }] };
  } } } };
  return {
    requests,
    analyze: createScenePipeline({ client, visionModel: 'vision-test', textModel: 'text-test' }),
  };
}
const image = 'data:image/jpeg;base64,example';
const detections = [{ keyword: 'Dog' }, { keyword: 'Person' }];

test('one image request and one text request produce all translations and 15 replies', async () => {
  const { requests, analyze } = setup();
  const result = await analyze(image, detections);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].model, 'vision-test');
  assert.equal(requests[0].messages[0].content[1].image_url.url, image);
  assert.equal(requests[0].messages[0].content[1].image_url.detail, 'low');
  assert.equal(requests[1].model, 'text-test');
  assert.equal(typeof requests[1].messages[0].content, 'string');
  assert.ok(!JSON.stringify(requests[1]).includes(image));
  assert.ok(requests[1].messages[0].content.includes(result.description));
  assert.equal(Object.values(result.roleReplies).flat().length, 15);
  for (const request of requests) {
    assert.equal(request.response_format.type, 'json_schema');
    assert.equal(request.response_format.json_schema.strict, true);
  }
  for (const role of ROLE_IDS) {
    const prompt = requests[1].messages[0].content;
    const config = rolePrompts[role];
    for (const original of [config.style, ...config.requirements, config.example]) {
      assert.ok(prompt.includes(original));
    }
  }
});

test('malformed first JSON fails after one request without repair or retries', async () => {
  const { requests, analyze } = setup(['```json\n{}\n```']);
  await assert.rejects(analyze(image, detections), /不是合法 JSON/);
  assert.equal(requests.length, 1);
});

test('missing translations fail before the second request', async () => {
  const incomplete = scene(); incomplete.translations = [];
  const { requests, analyze } = setup([incomplete]);
  await assert.rejects(analyze(image, detections), /缺少关键词翻译/);
  assert.equal(requests.length, 1);
});

test('malformed second JSON fails at two requests without a third repair call', async () => {
  const { requests, analyze } = setup([scene(), 'not JSON']);
  await assert.rejects(analyze(image, detections), /不是合法 JSON/);
  assert.equal(requests.length, 2);
});

test('rejects a missing role or an incomplete set of replies', async () => {
  for (const invalid of [(() => { const x = replies(); delete x.Robot; return x; })(),
    (() => { const x = replies(); x.Robot.pop(); return x; })()]) {
    const { requests, analyze } = setup([scene(), invalid]);
    await assert.rejects(analyze(image, detections));
    assert.equal(requests.length, 2);
  }
});

test('rejects duplicate angles, duplicate replies, and unexpected JSON fields', async () => {
  const invalids = [
    (() => { const x = replies(); x.Robot[1].angle = 'action'; return x; })(),
    (() => { const x = replies(); x.Robot[1].description = x.Robot[0].description; return x; })(),
    (() => { const x = replies(); x.FunnyBone[0].extra = 'unexpected'; return x; })(),
  ];
  for (const invalid of invalids) {
    const { requests, analyze } = setup([scene(), invalid]);
    await assert.rejects(analyze(image, detections));
    assert.equal(requests.length, 2);
  }
});

test('works with no AWS detections; translates the image keywords in the first call', async () => {
  const { requests, analyze } = setup();
  const result = await analyze(image, []);
  assert.equal(requests.length, 2);
  assert.equal(result.scene, 'Beach');
});
