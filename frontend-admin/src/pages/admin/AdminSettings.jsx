import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Space, message, Typography, Tag, Card, Form } from 'antd';
import { SaveOutlined, KeyOutlined } from '@ant-design/icons';
import { settingApi, authApi } from '../../api';

const { Title, Text } = Typography;

export default function AdminSettings() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pwdForm] = Form.useForm();

  const loadData = () => {
    setLoading(true);
    settingApi.list().then(res => setSettings(res.data)).finally(() => setLoading(false));
  };

  useEffect(loadData, []);

  const updateValue = (key, value) => {
    setSettings(settings.map(s => s.settingKey === key ? { ...s, settingValue: value } : s));
  };

  const handleSave = async (setting) => {
    await settingApi.update({ settingKey: setting.settingKey, settingValue: setting.settingValue });
    message.success(`已保存 ${setting.settingKey}`);
    loadData();
  };

  const handleChangePassword = async (values) => {
    try {
      await authApi.changePassword(values);
      message.success('密码已修改,请重新登录');
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_username');
      window.location.href = (import.meta.env.PROD ? '/admin/' : '/') + 'login';
    } catch (e) {
      message.error(e.response?.data?.message || '修改失败');
    }
  };

  const columns = [
    {
      title: '参数键', dataIndex: 'settingKey', key: 'settingKey', width: 240,
      render: v => <Tag color="blue">{v}</Tag>,
    },
    {
      title: '参数值', dataIndex: 'settingValue', key: 'settingValue',
      render: (v, r) => (
        <Input
          value={v}
          onChange={e => updateValue(r.settingKey, e.target.value)}
          style={{ maxWidth: 260 }}
        />
      ),
    },
    { title: '说明', dataIndex: 'description', key: 'description' },
    {
      title: '操作', key: 'action', width: 100,
      render: (_, r) => (
        <Button type="primary" size="small" icon={<SaveOutlined />} onClick={() => handleSave(r)}>
          保存
        </Button>
      ),
    },
  ];

  return (
    <div>
      <Title level={4} style={{ margin: 0, marginBottom: 12 }}>系统参数</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 12 }}>
        full_tier = 满阶(默认 5):查询某个阶数无数据时,自动回退展示满阶的评分情况
      </Text>
      <Table
        dataSource={settings}
        columns={columns}
        rowKey="settingKey"
        loading={loading}
        pagination={false}
        style={{ marginBottom: 24 }}
      />

      <Card title={<Space><KeyOutlined /> 修改管理员密码</Space>} size="small" style={{ maxWidth: 420 }}>
        <Form form={pwdForm} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item name="oldPassword" label="原密码" rules={[{ required: true, message: '请输入原密码' }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="newPassword" label="新密码" rules={[
            { required: true, message: '请输入新密码' },
            { min: 6, message: '新密码至少 6 位' },
          ]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit">修改密码</Button>
        </Form>
      </Card>
    </div>
  );
}
