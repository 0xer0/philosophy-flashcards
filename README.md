# 思辨卡 · Philosophia

> 84 个主要哲学理论的双面闪卡：翻转卡片、主动回忆、间隔复习、识别测验与可检索的理论库。

![思辨卡封面](assets/og-cover.png)

线上地址：<https://0xer0.github.io/philosophy-flashcards/>

## 学什么

收录 **84 个哲学理论**，覆盖 8 个领域、5 个时代切片（古典、中古、近代、现代、当代）和多种思想传统（西方、中国、印度、非洲与跨传统理论）。每个理论都是一张完整卡片，而不是只有一句定义的问答：

- **一句话要义**：用自己的话复述时先对齐核心。
- **三条核心主张**：拆开一个理论的论证骨架。
- **常见误区**：纠正最容易望文生义的地方。
- **反驳与争点**：每个立场都有对手与未决问题。
- **例子 / 应用**：把抽象概念放回具体情境。
- **思想家 / 代表文本**：给出继续阅读的入口。

| 领域 | 张数 | 代表理论 |
| --- | ---: | --- |
| 形而上学 | 10 | 柏拉图理念论、缘起与空、斯宾诺莎一元论、过程哲学 |
| 认识论 | 10 | 回忆说、格物致知、正理派量论、康德先验哲学、葛梯尔问题 |
| 伦理学 | 11 | 德性伦理、仁礼之学、兼爱、义务论、功利主义、关怀伦理 |
| 政治哲学 | 10 | 哲人王、民本、法家、社会契约、自由主义、马克思主义、罗尔斯与诺齐克 |
| 心灵与自我 | 10 | 无我、知觉束、行为主义、功能主义、感质、泛心论、延展心灵、生成认知 |
| 语言、逻辑与科学 | 10 | 三段论、逻辑实证主义、证伪主义、范式、蒯因整体论、语言游戏、严格指示词 |
| 宗教、美学与存在 | 11 | 本体论证明、五路证明、恶的问题、禅宗、康德美学、存在主义、荒诞哲学、他者伦理 |
| 当代批判与社会理论 | 12 | 福柯、德里达、批判理论、后殖民、女性主义认识论、交叉性、能力路径、承认、ANT、深层生态学、儒家角色伦理、Ubuntu |

> 这是一张思想地图，不是考试大纲。卡片把争论压缩成可记忆的骨架；遇到真正重要的理论，请顺着代表文本继续读。

## 怎么用

1. **学习卡**：先读问题，在脑中或纸上作答，再点击卡片或按 `Space` 翻面核对。翻面后按 `1 / 2 / 3`（生疏 / 模糊 / 掌握）评分并自动进入下一张。
2. **间隔复习**：评分会写入本机进度，并生成下次到期时间。首页的「今日队列」先排到期复习，再按每日目标补充新卡。
3. **理论库**：按领域、时代、学习状态或关键词搜索 84 个理论；点击卡片打开完整内容，或一键回到学习卡。
4. **识别测验**：阅读核心线索，在四个同领域理论中选出答案。每组 10 题，范围跟随当前领域、时代与研习范围；结束时可从错题开始复习。
5. **设置与数据**：切换纸面 / 夜读主题、每日目标（8 / 12 / 20 次），导出或导入 JSON 进度，清空学习记录。

数据只保存在当前浏览器的 `localStorage`（键名 `philosophia.v1`），没有账号、没有后端、没有追踪。换设备前可在设置里导出 JSON 再导入。

### 复习间隔

| 评分 | 状态 | 下次间隔 |
| --- | --- | --- |
| 生疏 | 重新学习 | 10 分钟 |
| 模糊 | 复习中 | 1 天；若此前已掌握则为 12 小时 |
| 掌握 | 已掌握 | 连续答「掌握」依次为 4、7、14、30、60 天；从其他状态首次答「掌握」为 4 天 |

评分、撤销、每日目标、截图与自动推进均由静态前端实现。每日练习计数同时包含翻卡评分和测验作答。

### 快捷键

| 操作 | 按键 |
| --- | --- |
| 翻面 / 显示答案 | `Space` 或 `Enter` |
| 上一张 / 下一张 | `←` / `→` |
| 生疏 / 模糊 / 掌握 | `1` / `2` / `3` |
| 收藏当前卡片 | `S` |
| 测验作答 | `1–4` 或 `A–D` |
| 进入下一题 / 查看结果 | `Enter` |

## 本地运行

这是一个零构建的静态站点，没有运行时依赖。

```bash
# 在仓库根目录（本仓库根目录就是站点根目录）
python3 -m http.server 8080
# 浏览器打开 http://localhost:8080/
```

需要使用 `http://localhost` 或 HTTPS 才能启用 Service Worker 离线缓存；直接双击 `index.html` 也能运行大部分功能，但离线缓存不会注册。

## 项目结构

```text
├── index.html                 页面骨架、元信息与 PWA 清单入口
├── styles.css                 设计系统、响应式布局与深浅主题
├── app.js                     学习队列、间隔复习、理论库、测验、设置与数据迁移
├── data/                      8 个领域的数据分片（共 84 张卡片）
│   ├── 01-metaphysics.js
│   ├── 02-epistemology.js
│   ├── 03-ethics.js
│   ├── 04-political.js
│   ├── 05-mind-self.js
│   ├── 06-language-science.js
│   ├── 07-religion-aesthetics-existence.js
│   └── 08-contemporary.js
├── fonts/                     按页面字符集裁剪并自托管的 WOFF2 字体与 fonts.css
├── assets/                    PWA 图标、favicon、OG 封面、Phosphor 图标子集与许可证
├── sw.js                      network-first + 离线回退的 Service Worker
├── manifest.webmanifest       PWA 安装清单
├── scripts/build_fonts.py     修改卡片或界面文字后的字体再裁剪脚本
├── .nojekyll                  关闭 GitHub Pages 的 Jekyll 构建
└── robots.txt
```

## 修改或新增卡片

每张卡是 `data/*.js` 中的一个对象，字段如下：

```js
{
  id: "plato-forms",                 // 全局唯一，英文 kebab-case
  field: "形而上学",                  // 必须是 8 个领域之一
  title: "柏拉图：理念论",
  en: "Theory of Forms",
  school: "柏拉图主义",
  era: "古典",                       // 古典 / 中古 / 近代 / 现代 / 当代
  tradition: "西方",
  difficulty: 2,                     // 1 入门 / 2 进阶 / 3 深入
  thinkers: ["柏拉图"],
  works: "《理想国》《斐多》《会饮》",
  keywords: ["理念", "分有", "可知世界"],
  clue: "测验用核心线索：不要直接出现理论标题或思想家姓名。",
  question: "学习卡正面：一个值得用自己的话回答的问题。",
  essence: "背面的一句话要义。",
  points: ["核心主张一", "核心主张二", "核心主张三"],
  misconception: "常见误区及纠正。",
  challenge: "主要反驳、争点或理论对手。",
  example: "例子或应用。",
}
```

改动后：

1. 用 `node --check app.js` 与 `node --check data/*.js` 做语法检查。
2. 如果新增了汉字，重新裁剪字体（否则新字会回退到系统字体）：

```bash
pip install fonttools brotli
python3 scripts/build_fonts.py --source /path/to/full-ttf-fonts
```

完整字体来源见 `assets/licenses/` 与下文。

3. 若更新已上线版本，请同时更新 `sw.js` 中的 `CACHE_NAME`，让老访客的离线缓存被替换。

## 部署到 GitHub Pages

本仓库的 `main` 分支根目录就是可发布站点，不含构建步骤，也无需 GitHub Actions：

1. 将站点文件推送到仓库 `main` 分支。
2. 在 GitHub 仓库的 **Settings → Pages → Build and deployment** 选择 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`。
3. 保存后等待 Pages 构建完成，访问 <https://0xer0.github.io/philosophy-flashcards/>。

`.nojekyll` 已包含在仓库中，GitHub Pages 会原样发布 `data/`、`fonts/` 等目录。所有资源路径均为相对路径，因此 project site 的子路径部署无需改配置。

## 设计与技术说明

- **视觉方向**：冷调纸面阅读室、钴蓝书脊、衬线标题与细网格；不用常见的紫色渐变或玻璃拟态卡片。
- **本地优先**：没有外部 CDN、分析脚本或网络字体请求；首次加载后由 Service Worker 提供离线回退。
- **无障碍**：语义化地标与标题层级、可见焦点、完整的键盘操作、`aria` 状态、对比度经过检查；已用 axe-core 对浅色与深色主题的主要视图审计，未发现自动可检出的违规。
- **动效**：翻面使用 Web Animations API；尊重 `prefers-reduced-motion`，并在低动态偏好下即时切换。
- **响应式**：桌面为侧栏 + 主内容；≤1024px 时侧栏变为带遮罩的抽屉；已检查 320px 小屏无横向溢出。

## 字体、图标与许可

代码与卡片文字以 MIT 许可发布，详见 [LICENSE](LICENSE)。第三方字体与图标遵循各自许可：

- **Noto Sans SC / Noto Serif SC**：SIL Open Font License 1.1（见 `assets/licenses/OFL-NotoSansSC.txt`、`assets/licenses/OFL-NotoSerifSC.txt`）。
- **Newsreader**（正体与斜体）：SIL Open Font License 1.1（见 `assets/licenses/OFL-Newsreader.txt`）。
- **DM Mono**：SIL Open Font License 1.1（见 `assets/licenses/OFL-DMMono.txt`）。
- **Phosphor Icons**：MIT License（见 `assets/licenses/Phosphor-LICENSE.txt`）。

为避免把整套中日韩字库发给访客，`fonts/` 中的 WOFF2 已按当前页面实际字符集裁剪；许可证文件随仓库保留。

## 已知边界

- 进度按浏览器和域名保存；清理站点数据、使用隐私窗口或切换设备不会自动同步，请用导出 / 导入备份。
- 卡片是对理论的压缩导读，不替代原著与二手研究；争议性解释已在「反驳与争点」中标出。
- 识别测验的干扰项取自同领域其他理论，适合练「辨认」；它不评估论证写作或文本细读能力。
- 离线缓存由浏览器管理；浏览器清理缓存或处于不支持 Service Worker 的环境时，联网访问仍可用。
