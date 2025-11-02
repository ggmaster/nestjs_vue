-- 用户信息表（关联Supabase Auth的auth.users表）
CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username VARCHAR(100) UNIQUE,
  phone VARCHAR(20) UNIQUE,
  energy_balance DECIMAL(12,2) DEFAULT 0.00,
  status VARCHAR(20) DEFAULT 'active',
  role VARCHAR(20) DEFAULT 'app_user',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 设备表
CREATE TABLE IF NOT EXISTS devices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  device_id VARCHAR(100) UNIQUE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  type VARCHAR(50) NOT NULL,
  firmware_version VARCHAR(50),
  status VARCHAR(20) DEFAULT 'online',
  last_active_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  volume_level INTEGER DEFAULT 80,
  is_bound BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 智能体表
CREATE TABLE IF NOT EXISTS agents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  device_id UUID REFERENCES devices(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  role VARCHAR(50) NOT NULL,
  persona TEXT,
  memory_enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 智能体记忆表
CREATE TABLE IF NOT EXISTS agent_memories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  importance INTEGER DEFAULT 5,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 模型配置表
CREATE TABLE IF NOT EXISTS models (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type VARCHAR(50) NOT NULL, -- voice_recognition, llm, tts
  name VARCHAR(100) NOT NULL,
  provider VARCHAR(50) NOT NULL,
  api_key VARCHAR(255),
  endpoint VARCHAR(255),
  config JSONB,
  cost_per_unit DECIMAL(10,6),
  unit_type VARCHAR(20), -- second, token, minute
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 支付套餐表
CREATE TABLE IF NOT EXISTS payment_packages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  energy INTEGER NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 支付订单表
CREATE TABLE IF NOT EXISTS payment_orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  package_id UUID REFERENCES payment_packages(id),
  amount DECIMAL(10,2) NOT NULL,
  energy INTEGER NOT NULL,
  payment_method VARCHAR(20) NOT NULL, -- alipay, wechat
  status VARCHAR(20) DEFAULT 'pending', -- pending, paid, failed, refunded
  order_no VARCHAR(100) UNIQUE NOT NULL,
  payment_no VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  paid_at TIMESTAMP WITH TIME ZONE
);

-- 能量消耗日志表
CREATE TABLE IF NOT EXISTS energy_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES agents(id) ON DELETE SET NULL,
  change_type VARCHAR(50) NOT NULL, -- recharge, voice_recognition, llm, tts, agent_usage, refund
  amount DECIMAL(12,2) NOT NULL,
  order_id UUID REFERENCES payment_orders(id) ON DELETE SET NULL,
  usage_details TEXT,
  balance DECIMAL(12,2) NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 计费周期表
CREATE TABLE IF NOT EXISTS billing_periods (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  start_date TIMESTAMP WITH TIME ZONE NOT NULL,
  end_date TIMESTAMP WITH TIME ZONE NOT NULL,
  total_consumed DECIMAL(12,2) DEFAULT 0.00,
  voice_recognition_cost DECIMAL(12,2) DEFAULT 0.00,
  llm_cost DECIMAL(12,2) DEFAULT 0.00,
  tts_cost DECIMAL(12,2) DEFAULT 0.00,
  agent_usage_cost DECIMAL(12,2) DEFAULT 0.00,
  status VARCHAR(20) DEFAULT 'open', -- open, closed
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  closed_at TIMESTAMP WITH TIME ZONE
);

-- 索引优化
CREATE INDEX IF NOT EXISTS idx_user_profiles_phone ON user_profiles(phone);
CREATE INDEX IF NOT EXISTS idx_user_profiles_username ON user_profiles(username);
CREATE INDEX IF NOT EXISTS idx_devices_user_id ON devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_device_id ON devices(device_id);
CREATE INDEX IF NOT EXISTS idx_agents_device_id ON agents(device_id);
CREATE INDEX IF NOT EXISTS idx_agent_memories_agent_id ON agent_memories(agent_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_user_id ON payment_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_orders_order_no ON payment_orders(order_no);
CREATE INDEX IF NOT EXISTS idx_energy_logs_user_id ON energy_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_energy_logs_timestamp ON energy_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_billing_periods_user_id ON billing_periods(user_id);
CREATE INDEX IF NOT EXISTS idx_billing_periods_status ON billing_periods(status);

-- 插入默认数据
INSERT INTO payment_packages (id, name, price, energy, description, is_active)
VALUES 
  (uuid_generate_v4(), '新手套餐', 9.9, 1000, '适合初次体验的用户', true),
  (uuid_generate_v4(), '标准套餐', 49.9, 5000, '适合日常使用', true),
  (uuid_generate_v4(), '高级套餐', 99.9, 10000, '适合重度用户', true),
  (uuid_generate_v4(), '尊享套餐', 199.9, 20000, '适合企业用户', true)
ON CONFLICT (name) DO NOTHING;

-- 创建触发器函数，更新 updated_at 字段
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为所有表添加更新触发器
CREATE TRIGGER update_user_profiles_timestamp
BEFORE UPDATE ON user_profiles
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER update_devices_timestamp
BEFORE UPDATE ON devices
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER update_agents_timestamp
BEFORE UPDATE ON agents
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER update_models_timestamp
BEFORE UPDATE ON models
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER update_payment_packages_timestamp
BEFORE UPDATE ON payment_packages
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

CREATE TRIGGER update_payment_orders_timestamp
BEFORE UPDATE ON payment_orders
FOR EACH ROW EXECUTE FUNCTION update_timestamp();

-- 创建事务管理函数
CREATE OR REPLACE FUNCTION begin_transaction()
RETURNS void AS $$
BEGIN
  -- PostgreSQL 自动处理事务，这里只是为了应用层调用方便
  NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION commit_transaction()
RETURNS void AS $$
BEGIN
  -- 事务会在函数执行完毕后自动提交
  NULL;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION rollback_transaction()
RETURNS void AS $$
BEGIN
  -- 在 PostgreSQL 函数中无法直接回滚事务
  -- 这里抛出异常来触发事务回滚
  RAISE EXCEPTION 'Transaction rolled back' USING ERRCODE = 'user_error';
END;
$$ LANGUAGE plpgsql;

-- 创建管理员角色检查函数
CREATE OR REPLACE FUNCTION check_admin_role(p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_role VARCHAR(20);
BEGIN
  SELECT role INTO v_role FROM user_profiles WHERE id = p_user_id;
  RETURN v_role = 'admin';
END;
$$ LANGUAGE plpgsql;

-- 创建能量余额检查函数
CREATE OR REPLACE FUNCTION check_energy_balance(p_user_id UUID, p_required_amount DECIMAL)
RETURNS BOOLEAN AS $$
DECLARE
  v_balance DECIMAL(12,2);
BEGIN
  SELECT energy_balance INTO v_balance FROM user_profiles WHERE id = p_user_id;
  RETURN v_balance >= p_required_amount;
END;
$$ LANGUAGE plpgsql;

-- 授权说明
COMMENT ON TABLE user_profiles IS '用户信息表（关联Supabase Auth）';
COMMENT ON TABLE devices IS '智能设备表';
COMMENT ON TABLE agents IS '智能体配置表';
COMMENT ON TABLE agent_memories IS '智能体记忆数据';
COMMENT ON TABLE models IS 'AI模型配置表';
COMMENT ON TABLE payment_packages IS '充值套餐表';
COMMENT ON TABLE payment_orders IS '支付订单表';
COMMENT ON TABLE energy_logs IS '能量消耗日志';
COMMENT ON TABLE billing_periods IS '计费周期表';

-- 创建Supabase Auth用户创建时的触发器函数
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.user_profiles (id, username, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', NULL),
    COALESCE(NEW.raw_user_meta_data->>'role', 'app_user')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 创建触发器
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- 提示
SELECT '数据库初始化完成' AS status;
