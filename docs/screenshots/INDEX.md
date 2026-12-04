# 截图索引（docs/screenshots/）

全部截图取自微信开发者工具模拟器（wechatide 隔离位 dsh-3，工程目录为仓库本体），
未经裁剪或修图。页面通过 query 参数 `scenario` 进入对应状态，走的仍是同一套校验与渲染
路径，没有绕过判定的调试后门（见 README「演示场景」）。

| 文件 | 入口参数 | 画面状态 |
| --- | --- | --- |
| `ac1-list.png` | `pages/resource/index?scenario=list` | 正常列表。顶部搜索框、类型切换（全部/我有资源/我要找资源）、排序（最新/热门/匹配度）、右侧筛选与列表/地图切换图标；首个卡片为「文创产品打样与小批量生产」，含类型角标「我有资源」、分类标签「技术合作」、两行标题、摘要、行业标签「数字文创」、发布企业「拾光文创」+ 街道、浏览量「112 次浏览」与相对时间「30 分钟前」。首屏 8 张卡片（游标分页第一页）。 |
| `ac1-skeleton.png` | `pages/resource/index?scenario=skeleton` | 首屏骨架。第一次分页请求被挂起，列表区显示 4 张骨架卡片（灰条形状对应标题行与正文行），未出现真实卡片，也未出现空态。 |
| `ac1-empty.png` | `pages/resource/index?scenario=empty` | 无结果空态。中部为提示图标 +「暂时还没有资源」+「清空筛选」按钮，列表区与骨架均不显示。 |
| `ac1-loading-more.png` | `pages/resource/index?scenario=loading` | 加载更多。第一页已经渲染（可见「寻找智能制造产线技改顾问」等卡片），列表底部出现「加载中…」指示器；第二个分页请求被挂起，指示器持续可见。 |
| `ac1-match-sort.png` | `pages/resource/index?scenario=match` | 匹配度排序。排序行第三项「匹配度」高亮，卡片按匹配度降序排列，首卡匹配度 95（工业软件定制开发与实施服务），依次 93、92；已认证用户可见该选项。 |
| `ac1-search-applied.png` | `pages/resource/index?scenario=list` 后输入关键字「共享」并确认 | 搜索生效。搜索框内为「共享」并带清除图标，类型切换与排序行不变；列表只剩命中的 8 条记录（标题或分类或行业含「共享」），证明关键字过滤与历史落库生效。 |
| `ac2-guest-sort-options.png` | `pages/resource/index?scenario=guest` | 游客态。排序行只有「最新 / 热门」两项，第三项「匹配度」不渲染；页面 data 的 `sortOptions` 长度为 2。 |
| `ac3-history-capped-10.png` | `pages/resource/index?scenario=list`，连续确认 12 个不同关键字后展开历史面板 | 搜索历史面板。面板标题「搜索历史」+ 右侧「清空」，下方为 10 个关键字气泡，最新「电池材料」在最前；最早的两个关键字已被挤出（上限 10，最新在前）。 |
| `ac3-history-cleared.png` | 承接上一张，点击面板右上角「清空」 | 一键清空后。历史面板整体收起消失，页面 data 的 `history` 长度为 0，搜索框与结果列表不受影响。 |
| `ac4-guest-publish-toast.png` | `pages/resource/index?scenario=guest`，点击右下角悬浮「发布」 | 未认证用户点发布。屏幕中部出现提示气泡「完成企业认证后即可发布资源」，页面未发生跳转（`wx.navigateTo` 调用次数为 0）。 |

## 与 AC 的对应

| AC | 需要的画面 | 对应文件 |
| --- | --- | --- |
| AC1 五种截图 | 正常列表 / 首屏骨架 / 无结果 / 加载更多 / 匹配度排序 | `ac1-list.png`、`ac1-skeleton.png`、`ac1-empty.png`、`ac1-loading-more.png`、`ac1-match-sort.png` |
| AC2 游客态无匹配度 | 排序行只有两项 | `ac2-guest-sort-options.png`（并以单测断言 `sortOptions` 深度等于两项） |
| AC3 历史 10 条与一键清空 | 面板 10 条 / 清空后为空 | `ac3-history-capped-10.png`、`ac3-history-cleared.png` |
| AC4 未认证发布提示 | 提示气泡 + 未跳转 | `ac4-guest-publish-toast.png`（并以页面 data/调用记录佐证） |

补充：`ac1-search-applied.png` 不属于 AC1 要求的五种状态，是搜索关键字过滤的附加取证。
