import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Space, message, Popconfirm, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { MapInfo, Season, Region } from '../types';
import * as api from '../services/adminApi';

export default function MapManagementPage() {
  const [data, setData] = useState<MapInfo[]>([]);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MapInfo | null>(null);
  const [form] = Form.useForm();

  const load = async () => {
    const [maps, s, r] = await Promise.all([api.getAdminMaps(), api.getAdminSeasons(), api.getRegions()]);
    setData(maps); setSeasons(s); setRegions(r);
  };
  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    if (editing) { await api.updateMap(editing.id, values); message.success('更新成功'); }
    else { await api.createMap(values); message.success('创建成功'); }
    setModalOpen(false); load();
  };

  const handleDelete = async (id: number) => { await api.deleteMap(id); message.success('删除成功'); load(); };

  const sName = (id: number) => seasons.find((s) => s.id === id)?.name || '';
  const rName = (id: number) => regions.find((r) => r.id === id)?.name || '';

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新增地图</Button>
      </Space>
      <Table dataSource={data} rowKey="id" columns={[
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '名称', dataIndex: 'name' },
        { title: '所属地区', dataIndex: 'regionId', render: (v: number) => rName(v) },
        { title: '所属赛季', dataIndex: 'seasonId', render: (v: number) => sName(v) },
        { title: '大分图', dataIndex: 'isBigPoint', render: () => <Tag color="blue">是</Tag> },
        { title: '操作', render: (_: unknown, r: MapInfo) => (
          <Space>
            <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); }}>编辑</Button>
            <Popconfirm title="确定删除?" onConfirm={() => handleDelete(r.id)}>
              <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          </Space>
        )},
      ]} />
      <Modal title={editing ? '编辑地图' : '新增地图'} open={modalOpen} onOk={handleSave} onCancel={() => setModalOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="regionId" label="所属地区" rules={[{ required: true }]}>
            <Select placeholder="选择地区">{regions.map((r) => <Select.Option key={r.id} value={r.id}>{r.name}</Select.Option>)}</Select>
          </Form.Item>
          <Form.Item name="seasonId" label="所属赛季" rules={[{ required: true }]}>
            <Select>{seasons.map((s) => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}</Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
