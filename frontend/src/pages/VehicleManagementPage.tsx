import { useEffect, useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, InputNumber, Space, message, Popconfirm, Tag } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Vehicle, GroupType } from '../types';
import { GroupTypeLabels } from '../types';
import * as api from '../services/adminApi';

export default function VehicleManagementPage() {
  const [data, setData] = useState<Vehicle[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form] = Form.useForm();

  const load = async () => { setData(await api.getAdminVehicles()); };
  useEffect(() => { load(); }, []);

  const handleSave = async () => {
    const values = await form.validateFields();
    if (editing) {
      await api.updateVehicle(editing.id, values);
      message.success('更新成功');
    } else {
      await api.createVehicle({ ...values, status: 'ENABLED' });
      message.success('创建成功');
    }
    setModalOpen(false);
    load();
  };

  const handleDelete = async (id: number) => {
    await api.deleteVehicle(id);
    message.success('删除成功');
    load();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setModalOpen(true); }}>新增车辆</Button>
      </Space>
      <Table dataSource={data} rowKey="id" columns={[
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: '名称', dataIndex: 'name' },
        { title: '组别', dataIndex: 'groupType', render: (v: GroupType) => <Tag color="blue">{GroupTypeLabels[v] || v}</Tag> },
        { title: 'ECU', render: (_: unknown, r: Vehicle) => `${r.ecuMin}-${r.ecuMax}` },
        { title: '状态', dataIndex: 'status', render: (v: string) => v === 'ENABLED' ? <Tag color="green">启用</Tag> : <Tag color="red">禁用</Tag> },
        { title: '操作', render: (_: unknown, r: Vehicle) => (
          <Space>
            <Button size="small" icon={<EditOutlined />} onClick={() => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); }}>编辑</Button>
            <Popconfirm title="确定删除?" onConfirm={() => handleDelete(r.id)}>
              <Button size="small" danger icon={<DeleteOutlined />}>删除</Button>
            </Popconfirm>
          </Space>
        )},
      ]} />
      <Modal title={editing ? '编辑车辆' : '新增车辆'} open={modalOpen} onOk={handleSave} onCancel={() => setModalOpen(false)}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="groupType" label="组别" rules={[{ required: true }]}>
            <Select>
              {Object.entries(GroupTypeLabels).map(([k, v]) => (
                <Select.Option key={k} value={k}>{v}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Space>
            <Form.Item name="ecuMin" label="ECU最小值"><InputNumber min={0} max={5} /></Form.Item>
            <Form.Item name="ecuMax" label="ECU最大值"><InputNumber min={0} max={5} /></Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}
