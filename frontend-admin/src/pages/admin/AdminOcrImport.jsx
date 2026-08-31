import React, { useEffect, useMemo, useState } from 'react';
import {
  Button, Card, Image as AntdImage, Input, InputNumber, Modal, Select, Space, Table, Tag, Typography,
  Upload, message,
} from 'antd';
import {
  FileExcelOutlined, InboxOutlined, SaveOutlined, ScanOutlined, SearchOutlined,
} from '@ant-design/icons';
import { carApi, mapApi, ocrApi } from '../../api';
import { matchKeyword } from '../../utils/pinyin';

const { Title, Text } = Typography;
const { Dragger } = Upload;

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// 上传前压缩:长边超过 maxSide 的大图在浏览器端等比缩放到 JPEG,
// 减少上传体积与后端解码/OCR 推理耗时;小图保持原样,避免二次压缩损失精度
// 长边阈值 2560:普通 1080p/2K 截图保持原样,仅对超大截图压缩,尽量不损失 OCR 精度
const compressImage = (file, maxSide = 2560, quality = 0.92) => new Promise((resolve) => {
  if (!file || !file.type || !file.type.startsWith('image/')) return resolve(file);
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    if (scale >= 1) {
      URL.revokeObjectURL(url);
      return resolve(file);
    }
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => {
      if (!blob) return resolve(file);
      const name = file.name.replace(/\.[^.]+$/, '.jpg');
      resolve(new File([blob], name, { type: 'image/jpeg' }));
    }, 'image/jpeg', quality);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    resolve(file);
  };
  img.src = url;
});

// 读取接口错误信息(blob 响应需先解析文本)
const getErrorMessage = async (e, fallback) => {
  try {
    const data = e.response && e.response.data;
    if (data instanceof Blob) {
      const text = await data.text();
      const parsed = JSON.parse(text);
      return parsed.message || fallback;
    }
    return (data && data.message) || fallback;
  } catch (err) {
    return fallback;
  }
};

export default function AdminOcrImport() {
  const [cars, setCars] = useState([]);
  const [maps, setMaps] = useState([]);
  const [carId, setCarId] = useState(null);
  const [tier, setTier] = useState(5);
  const [fileList, setFileList] = useState([]);
  const [rows, setRows] = useState([]);
  const [parsed, setParsed] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previews, setPreviews] = useState([]);
  const [searchKeyword, setSearchKeyword] = useState('');

  useEffect(() => {
    Promise.all([carApi.list(), mapApi.list()])
      .then(([cRes, mRes]) => {
        setCars(cRes.data);
        setMaps(mRes.data);
      })
      .catch(() => message.error('加载车辆/地图数据失败'));
  }, []);

  // 支持 Ctrl+V 直接从剪贴板粘贴截图(无需保存到本地再上传)
  useEffect(() => {
    const handlePaste = (e) => {
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      const files = [];
      for (const item of items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (!files.length) return;
      e.preventDefault();
      const now = Date.now();
      const newItems = files.map((f, i) => ({
        uid: `paste-${now}-${i}`,
        name: f.name || `剪贴板图片-${i + 1}.png`,
        status: 'done',
        originFileObj: f,
      }));
      setFileList(prev => [...prev, ...newItems]);
      message.success(`已从剪贴板添加 ${files.length} 张图片`);
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  // 释放图片预览 URL,避免内存泄漏
  useEffect(() => {
    const urls = previews;
    return () => { urls.forEach(u => URL.revokeObjectURL(u)); };
  }, [previews]);

  const mapOptions = useMemo(() => maps.map(m => ({
    label: m.region ? `${m.name} (${m.region})` : m.name,
    value: m.id,
  })), [maps]);

  const maxScore = parsed?.maxScore;

  // 前端按当前选择的地图重新去重:同一地图只保留最高分
  const effectiveRows = useMemo(() => {
    const best = new Map();
    rows.forEach(r => {
      if (!r.selectedMapId || r.score == null) return;
      const cur = best.get(r.selectedMapId);
      if (!cur || r.score > cur.score) best.set(r.selectedMapId, r);
    });
    return rows.map(r => {
      const dup = r.selectedMapId != null && best.get(r.selectedMapId) !== r;
      const scoreInvalid = r.score == null || r.score < 100 || (maxScore != null && r.score > maxScore);
      return { ...r, isDup: dup, scoreInvalid };
    });
  }, [rows, maxScore]);

  // 展示:隐藏重复行;按 确定(自动匹配+分数正常)→ 待确认 排序;支持关键字搜索
  const displayRows = useMemo(() => {
    const kw = searchKeyword.trim();
    const confirmed = r => r.matched && !r.scoreInvalid;
    return effectiveRows
      .filter(r => !r.isDup)
      .filter(r => !kw || matchKeyword(
        `${r.mapText || ''} ${r.rawLine || ''} ${r.mapName || ''} ${r.mapRegion || ''} ${r.score ?? ''}`,
        kw,
      ))
      .sort((a, b) => (confirmed(a) === confirmed(b) ? 0 : confirmed(a) ? -1 : 1));
  }, [effectiveRows, searchKeyword]);

  const validCount = effectiveRows.filter(
    r => !r.isDup && !r.scoreInvalid && r.selectedMapId != null
  ).length;

  const updateRow = (key, patch) => {
    setRows(prev => prev.map(r => (r.key === key ? { ...r, ...patch } : r)));
  };

  const handleParse = async () => {
    if (!carId) return message.warning('请先选择车辆');
    if (!fileList.length) return message.warning('请先上传分数截图');
    setParsing(true);
    try {
      const sources = fileList.filter(f => f.originFileObj);
      if (!sources.length) return message.warning('未获取到有效的图片文件,请重新上传');
      const files = (await Promise.all(sources.map(f => compressImage(f.originFileObj)))).filter(Boolean);
      if (!files.length) return message.warning('图片读取失败,请重新上传');
      const res = await ocrApi.parse(
        files,
        carId,
        tier,
      );
      setParsed(res.data);
      setPreviews(files.map(f => URL.createObjectURL(f)));
      setRows(res.data.rows.map((r, i) => ({
        ...r,
        key: `${i}-${Date.now()}`,
        selectedMapId: r.mapId,
        score: r.score,
        comment: '',
      })));
      message.success(`识别完成:共 ${res.data.total} 行`);
    } catch (e) {
      message.error(e.response?.data?.message || `图片识别失败${e.message ? ':' + e.message : ''}`);
    } finally {
      setParsing(false);
    }
  };

  const buildPayload = () => ({
    carId,
    tier,
    items: effectiveRows
      .filter(r => !r.isDup && !r.scoreInvalid && r.selectedMapId != null)
      .map(r => ({ mapId: r.selectedMapId, score: r.score, comment: r.comment })),
  });

  const handleExport = async () => {
    const payload = buildPayload();
    if (!payload.items.length) return message.warning('没有可导出的有效数据(请确认地图和分数已填好)');
    try {
      const blob = await ocrApi.exportExcel(payload);
      const car = cars.find(c => c.id === carId);
      downloadBlob(blob, `图片识别-${car?.name || carId}-${tier}阶.xlsx`);
      message.success('Excel 已生成');
    } catch (e) {
      message.error(await getErrorMessage(e, 'Excel 生成失败'));
    }
  };

  const handleImport = () => {
    const payload = buildPayload();
    if (!payload.items.length) return message.warning('没有可导入的有效数据(请确认地图和分数已填好)');
    Modal.confirm({
      title: '确认插入分数管理?',
      content: `将导入 ${payload.items.length} 条记录(车辆+地图+${tier}阶)。同一地图重复时自动保留最高分;已存在且原分数更高时跳过。`,
      okText: '确认导入',
      cancelText: '取消',
      onOk: async () => {
        setSubmitting(true);
        try {
          const res = await ocrApi.importData(payload);
          const d = res.data;
          message.success(`导入完成:新增 ${d.inserted} 条,更新 ${d.updated} 条,跳过 ${d.skipped} 条`);
          setRows([]);
          setParsed(null);
          setFileList([]);
        } catch (e) {
          message.error(await getErrorMessage(e, '导入失败'));
        } finally {
          setSubmitting(false);
        }
      },
    });
  };

  const columns = [
    {
      title: '图片',
      dataIndex: 'fileName',
      key: 'fileName',
      width: 150,
      ellipsis: true,
      render: v => v || '-',
    },
    {
      title: '识别文本',
      dataIndex: 'rawLine',
      key: 'rawLine',
      width: 220,
      ellipsis: true,
      render: (v, r) => (
        <span title={v}>
          {r.mapText ? <Tag style={{ marginRight: 4 }}>{r.mapText}</Tag> : null}
          {v}
        </span>
      ),
    },
    {
      title: '地图(可修改)',
      key: 'map',
      width: 260,
      render: (_, r) => (
        <Select
          showSearch
          allowClear
          placeholder="搜索并选择地图"
          style={{ width: '100%' }}
          value={r.selectedMapId}
          onChange={(v) => updateRow(r.key, { selectedMapId: v })}
          filterOption={(input, option) => matchKeyword(option?.label, input)}
          options={mapOptions}
        />
      ),
    },
    {
      title: '区域',
      key: 'region',
      width: 100,
      render: (_, r) => {
        const map = maps.find(m => m.id === r.selectedMapId);
        return map?.region || r.mapRegion || '-';
      },
    },
    {
      title: '分数',
      key: 'score',
      width: 130,
      render: (_, r) => (
        <InputNumber
          min={0}
          max={maxScore}
          style={{ width: '100%' }}
          value={r.score}
          onChange={(v) => updateRow(r.key, { score: v })}
        />
      ),
    },
    {
      title: '备注',
      key: 'comment',
      width: 140,
      render: (_, r) => (
        <Input
          placeholder="可选"
          value={r.comment}
          onChange={(e) => updateRow(r.key, { comment: e.target.value })}
        />
      ),
    },
    {
      title: '匹配状态',
      key: 'matched',
      width: 140,
      render: (_, r) => (
        <Space size={4} wrap>
          {r.matched ? (
            <Tag color="green">自动匹配</Tag>
          ) : (
            <Tag color="orange">需确认</Tag>
          )}
          {r.scoreInvalid ? <Tag color="volcano">分数需确认</Tag> : null}
        </Space>
      ),
    },
  ];

  const car = cars.find(c => c.id === carId);

  return (
    <div>
      <Title level={4} style={{ marginTop: 0 }}>图片识别导入</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        选择车辆后,上传该车不同地图的分数截图(图片为 7 行「地图名 + 分数」格式,地图名可截断)。
        后台自动识别文字并匹配地图库,同一地图重复时保留最高分;可核对后直接插入分数管理或导出 Excel。
      </Text>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space wrap style={{ width: '100%', marginBottom: 12 }}>
          <Select
            showSearch
            allowClear
            placeholder="选择车辆"
            style={{ width: 240 }}
            value={carId}
            onChange={setCarId}
            filterOption={(input, option) => matchKeyword(option?.label, input)}
            options={cars.map(c => ({ label: `${c.name} (${c.groupName})`, value: c.id }))}
          />
          <Select
            placeholder="阶数"
            style={{ width: 110 }}
            value={tier}
            onChange={setTier}
            options={[0, 1, 2, 3, 4, 5].map(t => ({ label: `${t}阶`, value: t }))}
          />
          <Button type="primary" icon={<ScanOutlined />} loading={parsing} onClick={handleParse}>
            开始识别
          </Button>
          <Button icon={<FileExcelOutlined />} onClick={handleExport}>生成 Excel</Button>
          <Button
            type="primary"
            danger
            icon={<SaveOutlined />}
            loading={submitting}
            disabled={!validCount}
            onClick={handleImport}
          >
            插入分数管理({validCount})
          </Button>
        </Space>
        <Dragger
          multiple
          accept="image/*"
          fileList={fileList}
          beforeUpload={() => false}
          onChange={({ fileList: fl }) => setFileList(fl)}
          style={{ padding: '8px 0' }}
        >
          <p className="ant-upload-drag-icon"><InboxOutlined /></p>
          <p className="ant-upload-text">点击或拖拽上传分数截图(可多张)</p>
          <p className="ant-upload-hint">
            支持 Ctrl+V 直接粘贴截图(无需保存到本地);支持 jpg / png / webp 等格式
          </p>
        </Dragger>
      </Card>

      {parsed && (
        <Card
          size="small"
          title={`识别结果:${car?.name || ''} · ${tier}阶`}
          extra={
            <Space>
              <Text type="secondary">共 {parsed.total} 行</Text>
              <Text type="success">自动匹配 {parsed.matchedCount}</Text>
              <Text type="warning">需确认 {parsed.reviewCount}</Text>
              <Text type="danger">重复已隐藏 {effectiveRows.filter(r => r.isDup).length}</Text>
            </Space>
          }
        >
          {previews.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                原图(点击可放大,便于与识别结果比对)
              </Text>
              <AntdImage.PreviewGroup>
                <Space wrap size={8}>
                  {previews.map((url, i) => (
                    <AntdImage
                      key={i}
                      src={url}
                      width={150}
                      style={{ border: '1px solid #f0f0f0', borderRadius: 8 }}
                    />
                  ))}
                </Space>
              </AntdImage.PreviewGroup>
            </div>
          )}
          <Space wrap style={{ marginBottom: 12 }} align="center">
            <Input
              allowClear
              placeholder="搜索地图名/识别文本/区域/分数"
              prefix={<SearchOutlined />}
              style={{ width: 300 }}
              value={searchKeyword}
              onChange={e => setSearchKeyword(e.target.value)}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              已按 确定→待确认 排序,重复行已隐藏
            </Text>
          </Space>
          <Table
            dataSource={displayRows}
            columns={columns}
            rowKey="key"
            size="small"
            pagination={{ pageSize: 20, showSizeChanger: false }}
            scroll={{ x: 1100 }}
          />
        </Card>
      )}
    </div>
  );
}
