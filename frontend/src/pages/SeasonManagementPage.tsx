import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, DatePicker, Space, message, Popconfirm, Tag, Switch } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Season } from '../types';
import * as api from '../services/adminApi';
import dayjs from 'dayjs';

export default function SeasonManagementPage() {
  const [data, setData] = useState<Season[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Season | null>(null);
  const [form] = Form.useForm();

  const load = async () => {
    const seasons = await api.getAdminSeasons();
    setData(seasons);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      startDate: values.dateRange?.[0]?.format('YYYY-MM-DD'),
      endDate: values.dateRange?.[1]?.format('YYYY-MM-DD'),
    };
    delete payload.dateRange;
    if (editing) {
      await api.updateSeason(editing.id, payload);
      message.success('更新成功');
    } else {
      await api.createSeason(payload);
      message.success('创建成功');
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (id: number) => {
    await api.deleteSeason(id);
    message.success('删除成功');
    load();
  };

  const openEdit = (s: Season) => {
    setEditing(s);
    form.setFieldsValue({
      ...s,
      dateRange: [dayjs(s.startDate), dayjs(s.endDate)],
    });
    setModalOpen(true);
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新增赛季</Button>
      </Space>
      <Table dataSource={data} rowKey="id" columns={[
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '名称', dataIndex: 'name' },
        { title: '开始日期', dataIndex: 'startDate' },
        { title: '结束日期', dataIndex: 'endDate' },
        { title: '当前', dataIndex: 'isCurrent', render: (v: boolean) => v ? <Tag color="blue">是</Tag> : <Tag>否</Tag> },
        { title: '操作', render: (_: unknown, r: Season) => (
          <Space>
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>编辑</Button>
            <Popconfirm title="确定删除?" onConfirm={() => handleDelete(r.id)}>
              <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          </Space>
        )},
      ]} />
      <Modal title={editing ? '编辑赛季' : '新增赛季'} open={modalOpen} onOk={handleSave} onCancel={() => setModalOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="dateRange" label="日期范围" rules={[{ required: true }]}>
            <DatePicker.RangePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="isCurrent" label="设为当前赛季" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
