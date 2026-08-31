import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Space, message, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Region } from '../types';
import * as api from '../services/adminApi';

export default function RegionManagementPage() {
  const [data, setData] = useState<Region[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Region | null>(null);
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  const load = async () => { setData(await api.getRegions()); };
  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    setLoading(true);
    try {
      if (editing) { await api.updateRegion(editing.id, values); message.success('更新成功'); }
      else { await api.createRegion(values); message.success('创建成功'); }
      setModalOpen(false); load();
    } catch { message.error('操作失败'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: number) => {
    try { await api.deleteRegion(id); message.success('删除成功'); load(); }
    catch { message.error('删除失败，该地区下可能还有地图'); }
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新增地区</Button>
      </Space>
      <Table dataSource={data} rowKey="id" columns={[
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '名称', dataIndex: 'name' },
        { title: '操作', render: (_: unknown, r: Region) => (
          <Space>
            <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); }}>编辑</Button>
            <Popconfirm title="确定删除?" onConfirm={() => handleDelete(r.id)}>
              <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          </Space>
        )},
      ]} />
      <Modal title={editing ? '编辑地区' : '新增地区'} open={modalOpen} onOk={handleSave} onCancel={() => setModalOpen(false)} confirmLoading={loading}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入地区名称' }]}>
            <Input placeholder="例如：芝加哥" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
