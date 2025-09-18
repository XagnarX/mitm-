# mitm++

基于 mitmproxy 的 HTTP/HTTPS 流量拦截和分析系统，支持智能去重存储和 Web 界面展示。

## 核心特性

- **流量拦截**: 基于 mitmproxy 的 HTTP/HTTPS 代理拦截
- **智能去重**: 基于请求结构 (header keys + body keys + query keys) 的 hash 去重
- **响应覆盖**: 相同请求结构的响应会被覆盖更新
- **API 查询**: RESTful API 支持多维度数据查询和筛选
- **Web 界面**: React + Ant Design 前端展示界面

## 技术栈

- **后端**: Python + mitmproxy + FastAPI + SQLAlchemy
- **数据库**: MySQL 8.0+
- **前端**: React 18 + TypeScript + Ant Design
- **进程管理**: PM2

## 系统架构

```
┌─────────────┐    ┌──────────────┐    ┌─────────────┐    ┌──────────────┐
│   Browser   │───▶│  mitmproxy   │───▶│   MySQL     │◀───│  FastAPI     │
│   Mobile    │    │  (Port 9180) │    │  Database   │    │  (Port 9182) │
└─────────────┘    └──────────────┘    └─────────────┘    └──────────────┘
                           │                                       │
                           ▼                                       ▼
                   ┌──────────────┐                        ┌──────────────┐
                   │ Proxy Web UI │                        │  API Docs    │
                   │  (Port 9181) │                        │  /docs       │
                   └──────────────┘                        └──────────────┘
                                                                   │
                                                                   ▼
                                                           ┌──────────────┐
                                                           │ React WebApp │
                                                           │  (Port 3000) │
                                                           └──────────────┘
```

## 快速开始

### 1. 环境准备

```bash
# 1. 安装 Python 依赖
pip install -r requirements.txt

# 2. 安装 Node.js 依赖
cd frontend && npm install

# 3. 安装 MySQL 并创建数据库
mysql -u root -p < database.sql

# 4. 安装 PM2 (全局)
npm install -g pm2
```

### 2. 配置文件

#### PM2 配置 (`ecosystem.config.js`)
```javascript
module.exports = {
  apps: [
    {
      name: 'mitm-api',
      script: 'python',
      args: 'main.py',
      cwd: '.',
      interpreter: 'none',
      env: {
        MITM_DB_HOST: 'localhost',
        MITM_DB_PORT: '3306',
        MITM_DB_USER: 'root',
        MITM_DB_PASSWORD: 'your_password',
        MITM_DB_NAME: 'mitmpp',
        MITM_PROXY_PORT: '9180',
        MITM_WEB_PORT: '9181',
        MITM_API_PORT: '9182'
      }
    },
    {
      name: 'mitm-proxy',
      script: 'python',
      args: '-m mitmproxy -s plugins/traffic_interceptor.py --web-host 0.0.0.0 --web-port 9181 -p 9180',
      cwd: '.',
      interpreter: 'none'
    },
    {
      name: 'mitm-frontend',
      script: 'npm',
      args: 'start',
      cwd: './frontend',
      interpreter: 'none',
      env: {
        BROWSER: 'none',
        PORT: '3000'
      }
    }
  ]
};
```

#### 数据库配置
```bash
# .env 文件或环境变量
MITM_DB_HOST=localhost
MITM_DB_PORT=3306
MITM_DB_USER=root
MITM_DB_PASSWORD=your_password
MITM_DB_NAME=mitmpp

# 服务端口配置
MITM_PROXY_PORT=9180      # mitmproxy 代理端口
MITM_WEB_PORT=9181        # mitmproxy Web UI 端口
MITM_API_PORT=9182        # FastAPI 服务端口
```

### 3. PM2 运行管理

#### 启动所有服务
```bash
# 使用 PM2 管理脚本启动
npm start
# 或者直接使用 PM2
pm2 start ecosystem.config.js
```

#### PM2 管理命令
```bash
# 查看服务状态
npm run status
# 或者: pm2 status

# 查看日志
npm run logs              # 所有服务日志
npm run logs:api          # API 服务日志
npm run logs:proxy        # 代理服务日志
npm run logs:frontend     # 前端服务日志

# 重启服务
npm restart               # 重启所有服务
npm run restart:frontend  # 重启前端服务

# 停止服务
npm stop                  # 停止所有服务

# 监控服务
npm run monitor           # PM2 监控界面
```

#### 服务访问地址
启动成功后可通过以下地址访问：

- 🌐 **前端管理界面**: http://localhost:3000
  - 流量分析仪表板
  - API端点管理
  - 请求记录查看
  - 多请求结构比较

- 🔌 **API 服务**: http://localhost:9182
  - RESTful API 接口
  - 数据查询和统计

- 📚 **API 文档**: http://localhost:9182/docs
  - Swagger UI 文档
  - 接口测试界面

- 🕸️ **mitmproxy Web UI**: http://localhost:9181
  - 实时流量监控
  - 请求/响应查看
  - 过滤和搜索

- 🔗 **代理服务**: `localhost:9180`
  - HTTP/HTTPS 代理配置

### 4. 代理配置

#### 浏览器代理设置
- HTTP/HTTPS 代理: `127.0.0.1:9180`
- 导入 mitmproxy 证书以支持 HTTPS 拦截

#### 移动设备代理设置
- 设置 WiFi 代理为电脑 IP:9180
- 安装 mitmproxy 证书

## 前端功能特性

### 🎛️ 流量分析仪表板
- **实时统计**: 端点数量、请求统计、响应率分析
- **数据可视化**: 域名分布图表、HTTP方法分布、时间趋势分析
- **快速概览**: 系统健康状态、数据传输量统计

### 🌐 API端点管理
- **智能分组**: 按域名自动分组展示
- **多维度筛选**: 支持HTTP方法、域名、创建时间筛选
- **批量操作**: 复制URL、生成cURL命令
- **详细信息**: 端点活跃度、请求数量趋势

### 📋 请求记录查看
- **全量展示**: 所有拦截的HTTP请求详细信息
- **高级筛选**: 按哈希值、端点、响应状态、时间范围筛选
- **快速搜索**: 支持请求哈希、Content-Type等字段搜索
- **分页浏览**: 高性能分页加载，支持大量数据

### 🔍 多请求结构比较 **(新功能)**
- **多选比较**: 支持同时选择最多6个请求进行结构对比
- **2D表格展示**: 统一的二维表格格式显示所有比较结果
- **字段差异分析**: 清晰标识每个请求的字段存在性 (✓/✗)
- **分类对比**: 分别比较请求头、查询参数、请求体字段结构
- **智能识别**: 自动识别JSON请求体并解析字段结构

## API 接口

### 端点查询
```bash
# 获取所有 API 端点
GET /api/endpoints?page=1&limit=50&method=GET&search=api

# 获取单个端点详情
GET /api/endpoints/{endpoint_id}

# 获取端点的请求列表
GET /api/endpoints/{endpoint_id}/requests?hash={request_hash}
```

### 请求查询
```bash
# 获取请求列表
GET /api/requests?hash={request_hash}&endpoint_id={id}

# 获取单个请求详情
GET /api/requests/{request_id}

# 获取请求的响应
GET /api/requests/{request_id}/response
```

### 响应查询
```bash
# 通过 request_hash 获取响应
GET /api/responses?request_hash={hash}
```

### 统计信息
```bash
# 获取统计数据
GET /api/stats/endpoints
```

### 健康检查
```bash
# 检查 API 服务状态
GET /api/
```

## 数据去重机制

### Request Hash 算法
基于请求结构计算 SHA256 hash，包含：
- **Header Keys** (排序后，排除时间相关 headers)
- **Body Keys** (JSON/Form 字段名，排序后)
- **Query Parameter Keys** (排序后)
- **Content Type** (标准化后)

### 存储逻辑
1. **相同 hash 的请求不重复存储**
2. **响应会覆盖更新** (保持最新)
3. **一对一映射** (request_id ↔ response)

## 项目结构

```
mitm++/
├── main.py                     # 主启动程序
├── requirements.txt            # Python 依赖
├── database.sql               # 数据库 schema
├── README.md                  # 项目文档
├── TODO.md                    # 开发进度
├── config/
│   └── settings.py            # 配置管理
├── models/
│   └── database.py            # 数据库模型和操作
├── utils/
│   └── hash_utils.py          # Hash 计算工具
├── plugins/
│   └── traffic_interceptor.py # mitmproxy 插件
├── api/
│   └── server.py              # FastAPI 服务
└── frontend/                  # React 前端
    ├── package.json           # NPM 配置和脚本
    ├── ecosystem.config.js    # PM2 配置文件
    ├── pm2.sh                # PM2 管理脚本
    ├── src/
    │   ├── components/        # React 组件
    │   ├── pages/            # 页面组件
    │   ├── services/         # API 服务
    │   └── utils/            # 工具函数
    └── public/               # 静态资源
```

## 开发状态

查看 [TODO.md](TODO.md) 了解详细的开发进度和计划。

### 已完成 ✅
- ✅ 数据库表结构设计
- ✅ Request 结构 hash 算法
- ✅ Response 覆盖更新机制
- ✅ mitmproxy 插件架构
- ✅ FastAPI 数据查询接口
- ✅ React + TypeScript + Ant Design 前端界面
- ✅ PM2 进程管理和部署
- ✅ 多请求结构比较功能
- ✅ 数据可视化图表
- ✅ 响应式设计和移动端适配

### 进行中 🔄
- 性能优化和缓存机制
- 更多数据分析功能

### 计划中 📋
- 数据导出功能 (CSV/JSON)
- 请求重放功能
- 更多筛选和高级搜索
- 用户认证和权限管理
- WebSocket 实时数据推送

## 快速启动指南

### 第一次部署
```bash
# 1. 克隆项目
git clone <repository-url>
cd mitm++

# 2. 安装依赖
pip install -r requirements.txt
cd frontend && npm install && cd ..
npm install -g pm2

# 3. 配置数据库
mysql -u root -p < database.sql

# 4. 启动所有服务
npm start

# 5. 访问应用
# 前端界面: http://localhost:3000
# API文档: http://localhost:9182/docs
```

### 日常使用
```bash
# 启动服务
npm start

# 查看状态
npm run status

# 查看日志
npm run logs

# 停止服务
npm stop
```

## 故障排除

### 常见问题

**Q: 端口冲突怎么办？**
A: 修改 `ecosystem.config.js` 中的端口配置，或停止占用端口的进程。

**Q: 数据库连接失败？**
A: 检查 MySQL 服务是否启动，确认数据库配置信息正确。

**Q: 前端编译失败？**
A: 删除 `node_modules` 和 `package-lock.json`，重新执行 `npm install`。

**Q: mitmproxy 证书问题？**
A: 访问 http://mitm.it 下载并安装证书。

### 日志位置
```bash
# PM2 日志
~/.pm2/logs/

# 应用日志
frontend/logs/
```

## 贡献

欢迎提交 Issue 和 Pull Request！

开发前请先阅读：
- 代码规范和提交规范
- 项目架构文档
- API 设计原则

## 许可证

MIT License