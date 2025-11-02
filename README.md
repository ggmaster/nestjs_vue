# 智能语音助手系统后端

基于 NestJS 的智能语音助手系统后端，提供用户认证、设备管理、智能体管理、大模型配置、支付和计费等功能。

## 项目结构

```
src/
├── auth/              # 认证模块
│   ├── strategies/    # 认证策略（JWT等）
│   ├── auth.module.ts # 认证模块配置
│   ├── auth.service.ts # 认证服务
│   └── auth.controller.ts # 认证控制器
├── devices/           # 设备管理模块
│   ├── devices.module.ts
│   ├── devices.service.ts
│   └── devices.controller.ts
├── agents/            # 智能体管理模块
│   ├── agents.module.ts
│   ├── agents.service.ts
│   └── agents.controller.ts
├── models/            # 大模型配置模块
│   ├── models.module.ts
│   ├── models.service.ts
│   └── models.controller.ts
├── payment/           # 支付管理模块
│   ├── payment.module.ts
│   ├── payment.service.ts
│   └── payment.controller.ts
├── billing/           # 计费管理模块
│   ├── billing.module.ts
│   ├── billing.service.ts
│   └── billing.controller.ts
├── common/            # 公共组件
│   ├── utils/         # 工具函数
│   ├── dto/           # 数据传输对象
│   └── interfaces/    # 接口定义
├── app.module.ts      # 主模块
├── app.controller.ts  # 主控制器
└── app.service.ts     # 主服务
```

## 核心功能

### 1. 用户认证系统
- 手机号注册/登录（验证码）
- 密码登录
- 密码重置
- JWT认证
- 用户信息管理

### 2. 设备管理
- 设备绑定/解绑
- 设备列表查询
- 设备状态更新
- 设备控制

### 3. 智能体管理
- 创建自定义智能体
- 智能体与设备关联
- 智能体记忆管理
- 智能体角色配置

### 4. 大模型配置
- 语音识别模型配置
- 大语言模型配置
- 语音合成模型配置
- 模型使用权限管理

### 5. 支付系统
- 充值套餐管理
- 订单创建
- 支付宝/微信支付集成
- 订单查询

### 6. 计费系统
- 能量消耗记录
- 账单生成
- 使用统计分析
- 成本控制

## 技术栈

- **框架**: NestJS
- **数据库**: PostgreSQL (通过 Supabase)
- **认证**: JWT
- **ORM**: Supabase JavaScript SDK
- **验证**: class-validator
- **配置管理**: @nestjs/config

## 安装和运行

### 前置要求

- Node.js 18+
- npm 或 yarn
- Supabase 账户和项目

### 安装步骤

1. 克隆仓库

```bash
git clone <repository-url>
cd <project-directory>
```

2. 安装依赖

```bash
npm install
# 或
yarn install
```

3. 配置环境变量

复制 `.env.example` 文件并根据需要修改：

```bash
cp .env.example .env
# 编辑 .env 文件，填入你的配置
```

4. 数据库迁移

确保你的 Supabase 数据库已创建所有必要的表。

5. 运行应用

```bash
# 开发模式
npm run start:dev

# 生产模式
npm run build
npm run start:prod
```

## API 文档

应用启动后，可以访问以下端点获取 API 信息：

- API 根路径: `http://localhost:3000/api`
- 健康检查: `http://localhost:3000/health`

## 数据库设计

### 主要表结构

1. **users** - 用户表
2. **devices** - 设备表
3. **agents** - 智能体表
4. **agent_memories** - 智能体记忆表
5. **models** - 模型配置表
6. **payment_packages** - 支付套餐表
7. **payment_orders** - 支付订单表
8. **energy_logs** - 能量消耗日志表
9. **billing_periods** - 计费周期表

## 安全措施

- JWT 认证保护 API
- 密码加密存储
- 输入验证
- 管理员权限控制
- 能量余额检查

## 注意事项

1. 本项目需要 Supabase 账户和正确的配置
2. 支付功能需要相应的支付平台账号
3. 大模型调用需要相应的 API 密钥
4. 生产环境请确保配置安全的 JWT 密钥和环境变量

## 许可证

MIT
