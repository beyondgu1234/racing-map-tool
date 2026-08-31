import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Switch, Space, Popconfirm, message, Typography, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { contentApi } from '../../api';

const { Title, Text } = Typography;
const { TextArea } = Input;

const TYPE_OPTIONS = [
  { label: '公告', value: 'announcement' },
  { label: '更新记录', value: 'update' },
];

const typeName = (t) => t === 'announcement' ? '公告' : t === 'update' ? '更新记录' : t;

export default function AdminContents() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    contentApi.list().then(res => setItems(res.data)).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    if (editingItem) {
      await contentApi.update(editingItem.id, values);
      message.success('更新成功');
    } else {
      await contentApi.create(values);
      message.success('创建成功');
    }
    setModalOpen(false);
    setEditingItem(null);
    form.resetFields();
    loadData();
  };

  const handleDelete = async (id) => {
    await contentApi.delete(id);
    message.success('删除成功');
    loadData();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    {
      title: '类型', dataIndex: 'type', key: 'type', width: 110,
      render: v => (
        <Tag color={v === 'announcement' ? '#e30613' : '#1890ff'}>{typeName(v)}</Tag>
      ),
    },
    { title: '标题', dataIndex: 'title', key: 'title', ellipsis: true },
    { title: '内容', dataIndex: 'content', key: 'content', ellipsis: true },
    {
      title: '启用', dataIndex: 'isEnabled', key: 'isEnabled', width: 80, align: 'center',
      render: v => v ? <Tag color="green">启用</Tag> : <Tag>停用</Tag>,
    },
    { title: '排序', dataIndex: 'sortOrder', key: 'sortOrder', width: 70, align: 'center' },
    {
      title: '更新时间', dataIndex: 'updatedAt', key: 'updatedAt', width: 170,
      render: v => v ? String(v).slice(0, 19).replace('T', ' ') : '-',
    },
    {
      title: '操作', key: 'action', width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => {
            setEditingItem(record);
            form.setFieldsValue(record);
            setModalOpen(true);
          }}>编辑</Button>
          <Popconfirm title="确定删除该条内容?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>公告 / 更新记录</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => {
          setEditingItem(null);
          form.resetFields();
          form.setFieldsValue({ type: 'announcement', isEnabled: true, sortOrder: 0 });
          setModalOpen(true);
        }}>新增内容</Button>
      </div>
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        内容通过用户端右下角「公告 / 更新记录」悬浮按钮展示;停用的内容前台不显示
      </Text>
      <Table dataSource={items} columns={columns} rowKey="id" loading={loading} pagination={false} />
      <Modal
        title={editingItem ? '编辑内容' : '新增内容'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => { setModalOpen(false); setEditingItem(null); }}
        width={560}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="type" label="类型" rules={[{ required: true, message: '请选择类型' }]}>
            <Select options={TYPE_OPTIONS} />
          </Form.Item>
          <Form.Item name="title" label="标题" rules={[{ required: true, message: '请输入标题' }]}>
            <Input placeholder="请输入标题" maxLength={200} />
          </Form.Item>
          <Form.Item name="content" label="内容" rules={[{ required: true, message: '请输入内容' }]}>
            <TextArea rows={6} placeholder="请输入正文内容(支持换行)" />
          </Form.Item>
          <Space size={32}>
            <Form.Item name="isEnabled" label="前台展示" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="sortOrder" label="排序(越大越靠前)">
              <InputNumber min={0} style={{ width: 120 }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
