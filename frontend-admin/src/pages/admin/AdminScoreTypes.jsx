import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Switch, Space, Popconfirm, message, Typography, ColorPicker } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { scoreTypeApi } from '../../api';

const { Title } = Typography;

export default function AdminScoreTypes() {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    scoreTypeApi.list().then(res => setTypes(res.data)).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload = { ...values, color: values.color?.toHexString?.() || values.color };
    if (editing) {
      await scoreTypeApi.update(editing.id, payload);
      message.success('更新成功');
    } else {
      await scoreTypeApi.create(payload);
      message.success('创建成功');
    }
    setModalOpen(false);
    setEditing(null);
    form.resetFields();
    loadData();
  };

  const handleDelete = async (id) => {
    await scoreTypeApi.delete(id);
    message.success('删除成功');
    loadData();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: '名称', dataIndex: 'name', key: 'name' },
    { title: '评分值', dataIndex: 'scoreValue', key: 'scoreValue', width: 90, align: 'center' },
    {
      title: '颜色', dataIndex: 'color', key: 'color', width: 90,
      render: v => <span style={{ display: 'inline-block', width: 18, height: 18, borderRadius: 4, background: v }} />,
    },
    {
      title: '是否大分图', dataIndex: 'isHighScore', key: 'isHighScore', width: 110, align: 'center',
      render: v => (v ? '是' : '否'),
    },
    { title: '排序', dataIndex: 'sortOrder', key: 'sortOrder', width: 70, align: 'center' },
    {
      title: '操作', key: 'action', width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => {
            setEditing(record);
            form.setFieldsValue(record);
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
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>评分类型管理</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => {
          setEditing(null);
          form.resetFields();
          setModalOpen(true);
        }}>新增类型</Button>
      </div>
      <Table dataSource={types} columns={columns} rowKey="id" loading={loading} pagination={false} />
      <Modal
        title={editing ? '编辑评分类型' : '新增评分类型'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => { setModalOpen(false); setEditing(null); }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="如 大分图" />
          </Form.Item>
          <Form.Item name="scoreValue" label="评分值" rules={[{ required: true, message: '请输入评分值' }]}>
            <InputNumber min={1} max={5} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="color" label="颜色">
            <ColorPicker />
          </Form.Item>
          <Form.Item name="isHighScore" label="是否算大分图" valuePropName="checked">
            <Switch />
          </Form.Item>
          <Form.Item name="sortOrder" label="排序" initialValue={0}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
