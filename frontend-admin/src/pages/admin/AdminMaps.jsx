import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Space, Popconfirm, message, Typography } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { mapApi } from '../../api';
import { matchKeyword } from '../../utils/pinyin';

const { Title } = Typography;

export default function AdminMaps() {
  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMap, setEditingMap] = useState(null);
  const [filterRegion, setFilterRegion] = useState(null);
  const [form] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    mapApi.list().then(res => setMaps(res.data)).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const regions = [...new Set(maps.map(m => m.region).filter(Boolean))];
  const filteredMaps = maps.filter(m => !filterRegion || m.region === filterRegion);

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      region: Array.isArray(values.region) ? (values.region[0] || '') : (values.region || ''),
    };
    try {
      if (editingMap) {
        await mapApi.update(editingMap.id, payload);
        message.success('更新成功');
      } else {
        await mapApi.create(payload);
        message.success('创建成功');
      }
      setModalOpen(false);
      setEditingMap(null);
      form.resetFields();
      loadData();
    } catch (e) {
      message.error(e.response?.data?.message || '保存失败,请重试');
    }
  };

  const handleDelete = async (id) => {
    await mapApi.delete(id);
    message.success('删除成功');
    loadData();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: '地图名称', dataIndex: 'name', key: 'name' },
    {
      title: '区域', dataIndex: 'region', key: 'region', width: 140,
      render: v => v || <span style={{ color: '#999' }}>未设置</span>,
    },
    { title: '描述', dataIndex: 'description', key: 'description' },
    {
      title: '操作', key: 'action', width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => {
            setEditingMap(record);
            form.setFieldsValue({
              ...record,
              region: record.region ? [record.region] : undefined,
            });
            setModalOpen(true);
          }}>编辑</Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <Title level={4} style={{ margin: 0 }}>地图管理</Title>
        <Space wrap>
          <Select
            allowClear
            placeholder="按区域筛选"
            style={{ width: 160 }}
            value={filterRegion}
            onChange={setFilterRegion}
            options={regions.map(r => ({ label: r, value: r }))}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setEditingMap(null);
            form.resetFields();
            setModalOpen(true);
          }}>新增地图</Button>
        </Space>
      </div>
      <Table dataSource={filteredMaps} columns={columns} rowKey="id" loading={loading} pagination={false} />
      <Modal
        title={editingMap ? '编辑地图' : '新增地图'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => { setModalOpen(false); setEditingMap(null); }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="地图名称" rules={[{ required: true, message: '请输入地图名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="region" label="区域" tooltip="下拉选择已有区域,也可直接输入新区域">
            <Select
              allowClear
              showSearch
              mode="tags"
              maxCount={1}
              placeholder="选择或输入区域,如 旧金山"
              options={regions.map(r => ({ label: r, value: r }))}
              filterOption={(input, option) => matchKeyword(option?.label, input)}
            />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
