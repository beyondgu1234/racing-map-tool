import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, DatePicker, Space, Popconfirm, message, Typography, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, CheckCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { seasonApi } from '../../api';

const { Title, Text } = Typography;

export default function AdminSeasons() {
  const [seasons, setSeasons] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSeason, setEditingSeason] = useState(null);
  const [form] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    seasonApi.list().then(res => setSeasons(res.data)).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      startDate: values.startDate ? values.startDate.format('YYYY-MM-DD') : null,
      endDate: values.endDate ? values.endDate.format('YYYY-MM-DD') : null,
    };
    if (editingSeason) {
      await seasonApi.update(editingSeason.id, payload);
      message.success('更新成功');
    } else {
      await seasonApi.create(payload);
      message.success('创建成功');
    }
    setModalOpen(false);
    setEditingSeason(null);
    form.resetFields();
    loadData();
  };

  const handleActivate = async (id, name) => {
    await seasonApi.activate(id);
    message.success(`已将「${name}」设为当前赛季`);
    loadData();
  };

  const handleDelete = async (id) => {
    await seasonApi.delete(id);
    message.success('删除成功');
    loadData();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    {
      title: '赛季名称', dataIndex: 'name', key: 'name',
      render: (v, r) => (
        <Space>
          {v}
          {r.isActive && <Tag color="#e30613"><CheckCircleOutlined /> 当前赛季</Tag>}
        </Space>
      ),
    },
    { title: '开始日期', dataIndex: 'startDate', key: 'startDate', width: 130, render: v => v || '-' },
    { title: '结束日期', dataIndex: 'endDate', key: 'endDate', width: 130, render: v => v || '-' },
    { title: '排序', dataIndex: 'sortOrder', key: 'sortOrder', width: 80, align: 'center' },
    {
      title: '操作', key: 'action', width: 230,
      render: (_, record) => (
        <Space>
          {!record.isActive && (
            <Button type="link" size="small" onClick={() => handleActivate(record.id, record.name)}>
              设为当前
            </Button>
          )}
          <Button type="link" icon={<EditOutlined />} onClick={() => {
            setEditingSeason(record);
            form.setFieldsValue({
              ...record,
              startDate: record.startDate ? dayjs(record.startDate) : null,
              endDate: record.endDate ? dayjs(record.endDate) : null,
            });
            setModalOpen(true);
          }}>编辑</Button>
          <Popconfirm title="确定删除该赛季？" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>赛季管理</Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => {
          setEditingSeason(null);
          form.resetFields();
          setModalOpen(true);
        }}>新增赛季</Button>
      </div>
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        同时只有一个"当前赛季";首页与分数查询会使用当前赛季的新图/基础分调整信息
      </Text>
      <Table dataSource={seasons} columns={columns} rowKey="id" loading={loading} pagination={false} />
      <Modal
        title={editingSeason ? '编辑赛季' : '新增赛季'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => { setModalOpen(false); setEditingSeason(null); }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="赛季名称" rules={[{ required: true, message: '请输入赛季名称' }]}>
            <Input placeholder="如 S2 赛季" />
          </Form.Item>
          <Space style={{ width: '100%' }} align="start">
            <Form.Item name="startDate" label="开始日期" style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="endDate" label="结束日期" style={{ flex: 1 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="sortOrder" label="排序" initialValue={0}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
