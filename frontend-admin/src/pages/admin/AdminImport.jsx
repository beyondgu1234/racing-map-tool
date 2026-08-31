import React, { useState } from 'react';
import {
  Card, Tabs, Button, Input, Upload, Space, message, Typography, Alert, Tag, Divider,
} from 'antd';
import { DownloadOutlined, CloudUploadOutlined, PlayCircleOutlined, FileExcelOutlined } from '@ant-design/icons';
import { importApi } from '../../api';

const { Title, Text } = Typography;

const TYPE_CONFIG = {
  cars: {
    label: '车辆',
    headers: ['name', 'groupName', 'brand', 'strength', 'popularity'],
    sample: ['法拉利 SF90', '极限组', 'Ferrari', '9', '8600'],
    fields: [
      'name 车辆名称(必填)',
      'groupName 组别(不存在会自动创建)',
      'brand 品牌(可选)',
      'strength 强度值 1-10(可选,用于查询页按强度排序)',
      'popularity 热度/玩的人数(可选,用于查询页按热度排序)',
    ],
  },
  maps: {
    label: '地图',
    headers: ['name', 'region', 'description'],
    sample: ['观光环道', '旧金山', '旧金山区域观光环道'],
    fields: ['name 地图名称(必填)', 'region 区域(如:旧金山、芝加哥)', 'description 描述'],
  },
  scores: {
    label: '评分(车辆×地图×阶数)',
    headers: ['carName', 'mapName', 'mapRegion', 'tier', 'scoreTypeName', 'bestLapTime', 'bestScore', 'comment'],
    sample: ['法拉利 SF90', '观光环道', '旧金山', '5', '大分图', '2:08.500', '1520', '满阶优势大'],
    fields: [
      'carName 车辆名称(必填,需已存在)',
      'mapName 地图名称(必填,需已存在)',
      'mapRegion 地图区域(可选,同名地图跨区域时用于精确匹配)',
      'tier 阶数 0-5(留空默认 5 阶)',
      'scoreTypeName 评分类型(大分图/优势图/一般/劣势图,默认一般)',
      'bestLapTime 最佳圈速(分:秒.毫秒,如 1:23.456;也支持纯秒,可选)',
      'bestScore 实际最高分(可选,建议满阶录入)',
      'comment 备注',
    ],
  },
  'season-maps': {
    label: '赛季地图',
    headers: ['seasonName', 'mapName', 'isNewMap', 'newMapBonus'],
    sample: ['S1 赛季', '东京高速公路', '1', '100'],
    fields: [
      'seasonName 赛季名称(留空=当前赛季)',
      'mapName 地图名称(必填,需已存在)',
      'isNewMap 是否新图(1/0)',
      'newMapBonus 新图加分',
    ],
  },
};

const parseCSV = (text) => {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(c => c !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some(c => c !== '')) rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (r[idx] ?? '').trim(); });
    return obj;
  });
};

export default function AdminImport() {
  const [type, setType] = useState('cars');
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const config = TYPE_CONFIG[type];

  const downloadTemplate = async (format = 'csv') => {
    if (format === 'excel') {
      try {
        const res = await importApi.template(type);
        const url = URL.createObjectURL(new Blob([res.data], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `template_${type}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (e) {
        message.error('模板生成失败:' + (e.response?.data?.message || e.message));
      }
      return;
    }
    const header = config.headers.join(',');
    const sample = config.sample.join(',');
    const blob = new Blob(['\uFEFF' + header + '\n' + sample + '\n'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template_${type}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFile = (file) => {
    if (/\.xlsx?$/i.test(file.name)) {
      setLoading(true);
      importApi.excel(type, file)
        .then(res => setResult(res.data))
        .catch(e => message.error(e.response?.data?.message || 'Excel 导入失败'))
        .finally(() => setLoading(false));
      return false;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const bytes = new Uint8Array(reader.result);
      let text = new TextDecoder('utf-8').decode(bytes);
      // 中文版 Excel 导出的 CSV 通常是 GBK 编码,UTF-8 解码会出现乱码(替换符),自动改用 GBK 解码
      if (text.includes('\uFFFD')) {
        try {
          const gbkText = new TextDecoder('gbk').decode(bytes);
          if (!gbkText.includes('\uFFFD')) {
            text = gbkText;
          }
        } catch (e) {
          /* 浏览器不支持 gbk 时保留 UTF-8 结果 */
        }
      }
      if (text.startsWith('\uFEFF')) {
        text = text.slice(1);
      }
      setText(text);
    };
    reader.readAsArrayBuffer(file);
    return false;
  };

  const handleImport = async () => {
    if (!text.trim()) { message.warning('请先粘贴或上传数据'); return; }
    let data;
    try {
      const trimmed = text.trim();
      data = trimmed.startsWith('[') ? JSON.parse(trimmed) : parseCSV(text);
      if (!Array.isArray(data) || data.length === 0) throw new Error('没有可导入的数据行');
    } catch (e) {
      message.error(`数据解析失败:${e.message}`);
      return;
    }
    setLoading(true);
    try {
      const res = await importApi.run({ type, data });
      setResult(res.data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Title level={4} style={{ margin: 0, marginBottom: 12 }}>数据导入</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        支持 CSV 或 JSON 数组;CSV 自动识别 UTF-8 / GBK 编码(Excel 导出的文件也能直接导入)。导入评分前请先确保车辆与地图已存在(可先导入车辆、地图)
      </Text>

      <Tabs
        activeKey={type}
        onChange={setType}
        items={Object.entries(TYPE_CONFIG).map(([key, cfg]) => ({
          key,
          label: cfg.label,
        }))}
      />

      <Card size="small" title={`${config.label}导入字段`} style={{ marginBottom: 16 }}>
        <Space wrap>
          {config.fields.map(f => <Tag key={f} color="blue" style={{ fontSize: 12 }}>{f}</Tag>)}
        </Space>
        <Divider style={{ margin: '12px 0' }} />
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={downloadTemplate}>下载 CSV 模板(纯文本)</Button>
          <Button icon={<FileExcelOutlined />} onClick={() => downloadTemplate('excel')}>下载 Excel 模板(含下拉)</Button>
          <Upload accept=".csv,.txt,.json,.xlsx" showUploadList={false} beforeUpload={handleFile}>
            <Button icon={<CloudUploadOutlined />}>选择文件</Button>
          </Upload>
        </Space>
        <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
          Excel 模板中「车辆名称、地图名称、区域、阶数、评分类型、赛季、组别」等列都有下拉选择;CSV 为纯文本,不支持下拉。
          请下载「Excel 模板(含下拉)」,从第 2 行开始点击单元格即可看到下拉箭头。
        </Text>
      </Card>

      <Input.TextArea
        rows={10}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={'粘贴 CSV(首行为表头)或 JSON 数组,如:\n' + config.headers.join(',') + '\n' + config.sample.join(',')}
        style={{ fontFamily: 'Consolas, monospace', fontSize: 13 }}
      />

      <Button
        type="primary"
        size="large"
        icon={<PlayCircleOutlined />}
        loading={loading}
        onClick={handleImport}
        block
        style={{ marginTop: 16 }}
      >
        开始导入
      </Button>

      {result && (
        <Alert
          style={{ marginTop: 16 }}
          type={result.errors.length > 0 ? 'warning' : 'success'}
          showIcon
          message={`导入完成:成功 ${result.successCount} 行${result.errors.length > 0 ? `,失败 ${result.errors.length} 行` : ''}`}
          description={result.errors.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 200, overflow: 'auto' }}>
              {result.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          ) : null}
        />
      )}
    </div>
  );
}
