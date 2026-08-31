import { pinyin } from 'pinyin-pro';

const compact = (arr) => (arr || []).join('').replace(/\s+/g, '').toLowerCase();

/** 中文文本 → [全拼(无空格), 拼音缩写],如 内环枢纽 → ['neihuanshuniu', 'nhsn'];非中文原样小写 */
export const pinyinKeys = (text) => {
  if (!text) return [];
  try {
    const full = compact(pinyin(text, { toneType: 'none', type: 'array' }));
    const abbr = compact(pinyin(text, { pattern: 'first', toneType: 'none', type: 'array' }));
    const keys = [];
    if (full) keys.push(full);
    if (abbr && abbr !== full) keys.push(abbr);
    return keys;
  } catch {
    return [];
  }
};

/** 关键字是否匹配文本:中文原文 / 全拼 / 拼音缩写均可;英文、数字原样匹配 */
export const matchKeyword = (text, keyword) => {
  const kw = (keyword || '').trim().toLowerCase().replace(/\s+/g, '');
  if (!kw) return true;
  const raw = (text || '').toLowerCase();
  if (raw.replace(/\s+/g, '').includes(kw)) return true;
  return pinyinKeys(text).some(k => k.includes(kw));
};
