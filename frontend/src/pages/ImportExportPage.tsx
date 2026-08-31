import { useState } from 'react';
import { Card, Row, Col, Select, Button, Upload, message, Space, Typography } from 'antd';
import { UploadOutlined, DownloadOutlined } from '@ant-design/icons';
import * as api from '../services/adminApi';

const { Title } = Typography;

export default function ImportExportPage() {
  const [importType, setImportType] = useState('seasons');
  const [exportType, setExportType] = useState('seasons');
  const [importing, setImporting] = useState(false);

  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const msg = await api.importData(importType, file);
      message.success(msg || '导入成功');
    } catch { message.error('导入失败'); }
    finally { setImporting(false); }
    return false;
  };

  const handleExport = async () => {
    try { await api.exportData(exportType); message.success('导出成功'); }
    catch { message.error('导出失败'); }
  };

  return (
    <div>
      <Title level={4}>数据导入导出</Title>
      <Row gutter={[24, 24]}>
        <Col xs={24} md={12}>
          <Card title="数据导入">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Select value={importType} onChange={setImportType} style={{ width: '100%' }}>
                <Select.Option value="seasons">赛季</Select.Option>
                <Select.Option value="vehicles">车辆</Select.Option>
                <Select.Option value="maps">地图</Select.Option>
              </Select>
              <Upload beforeUpload={handleImport} showUploadList={false} accept=".xlsx">
                <Button icon={<UploadOutlined />} loading={importing} block>选择文件导入</Button>
              </Upload>
            </Space>
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title="数据导出">
            <Space direction="vertical" style={{ width: '100%' }}>
              <Select value={exportType} onChange={setExportType} style={{ width: '100%' }}>
                <Select.Option value="seasons">赛季</Select.Option>
                <Select.Option value="vehicles">车辆</Select.Option>
                <Select.Option value="maps">地图</Select.Option>
              </Select>
              <Button icon={<DownloadOutlined />} onClick={handleExport} block>导出 Excel</Button>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
