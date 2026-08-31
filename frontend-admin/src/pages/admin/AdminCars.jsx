import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Space, Popconfirm, message, Typography, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { carApi, groupApi } from '../../api';
import { matchKeyword } from '../../utils/pinyin';

const { Title, Text } = Typography;

export default function AdminCars() {
  const [cars, setCars] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filterGroupId, setFilterGroupId] = useState(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [form] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    Promise.all([carApi.list(), groupApi.list()])
      .then(([cRes, gRes]) => { setCars(cRes.data); setGroups(gRes.data); })
      .finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const filteredCars = cars.filter(c => {
    if (filterGroupId && c.groupId !== filterGroupId) return false;
    if (!matchKeyword(c.name, searchKeyword) && !matchKeyword(c.brand, searchKeyword)) return false;
    return true;
  });

  const handleSave = async () => {
    const values = await form.validateFields();
    if (editing) {
      await carApi.update(editing.id, values);
      message.success('更新成功');
    } else {
      await carApi.create(values);
      message.success('创建成功');
    }
    setModalOpen(false);
    setEditing(null);
    form.resetFields();
    loadData();
  };

  const handleDelete = async (id) => {
    await carApi.delete(id);
    message.success('删除成功');
    loadData();
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', key: 'id', width: 60 },
    { title: '车辆名称', dataIndex: 'name', key: 'name' },
    { title: '组别', dataIndex: 'groupName', key: 'groupName', render: v => <Tag color="red">{v}</Tag> },
    { title: '品牌', dataIndex: 'brand', key: 'brand', render: v => v || '-' },
    {
      title: '强度', dataIndex: 'strength', key: 'strength', width: 80, align: 'center',
      render: v => v > 0 ? <Text strong style={{ color: '#e30613' }}>{v}</Text> : '-',
    },
    {
      title: '热度(玩的人数)', dataIndex: 'popularity', key: 'popularity', width: 120, align: 'center',
      render: v => v > 0 ? v.toLocaleString() : '-',
    },
    { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
    {
      title: '操作', key: 'action', width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => {
            setEditing(record);
            form.setFieldsValue(record);
            setModalOpen(true);
          }}>编辑</Button>
          <Popconfirm title="确定删除？删除会同时删除该车评分" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
        <Title level={4} style={{ margin: 0 }}>车辆管理</Title>
        <Space wrap>
          <Select
            allowClear
            placeholder="按组别筛选"
            style={{ width: 130 }}
            value={filterGroupId}
            onChange={setFilterGroupId}
            options={groups.map(g => ({ label: g.name, value: g.id }))}
          />
          <Input
            allowClear
            placeholder="搜索车辆名称/品牌"
            prefix={<SearchOutlined />}
            style={{ width: 200 }}
            value={searchKeyword}
            onChange={e => setSearchKeyword(e.target.value)}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => {
            setEditing(null);
            form.resetFields();
            setModalOpen(true);
          }}>新增车辆</Button>
        </Space>
      </div>
      <Table dataSource={filteredCars} columns={columns} rowKey="id" loading={loading} pagination={{ pageSize: 20 }} />
      <Modal
        title={editing ? '编辑车辆' : '新增车辆'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => { setModalOpen(false); setEditing(null); }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="车辆名称" rules={[{ required: true, message: '请输入车辆名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="groupId" label="组别" rules={[{ required: true, message: '请选择组别' }]}>
            <Select options={groups.map(g => ({ label: g.name, value: g.id }))} />
          </Form.Item>
          <Form.Item name="brand" label="品牌">
            <Input placeholder="可选,无需填写" />
          </Form.Item>
          <Form.Item name="strength" label="强度值(1-10)" tooltip="越大越强,查询页可按强度排序" initialValue={0}>
            <InputNumber min={0} max={10} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="popularity" label="热度(玩的人数)" tooltip="查询页可按热度排序" initialValue={0}>
            <InputNumber min={0} step={100} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="description" label="描述">
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
