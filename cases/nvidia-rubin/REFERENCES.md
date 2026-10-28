# NVIDIA Rubin GPU：参考资料

调研日期：2026-10-22（定时任务自动执行）。照片和视频只作建模参考，未内嵌进页面。

## 选型：为什么是 Rubin（VR200）

- 截至 2026-10-22，NVIDIA 已发布并开始交付的最新、性能最强的 GPU 是数据中心的 **Rubin**（Vera Rubin 平台）。CES 2026（1 月）宣布“全面量产”，GTC 2026（3 月）给出完整规格，2026 年下半年开始交付云厂商（媒体报道：微软 8 月收到首批量产系统，Supermicro 9 月开始出货 NVL72 机架）。
- Rubin Ultra（HBM4E、更大机架）在路线图上排在 2027 年，尚未发布；Rubin CPX 是面向长上下文预填充的另一款 GDDR7 加速器，不是旗舰。
- 消费级旗舰仍是 Blackwell 架构的 GeForce RTX 5090（2025 年 1 月），算力和显存远小于数据中心卡，因此不选。

## 数据表

| 项目 | 取值 | 来源 | 说明 |
|---|---|---|---|
| 晶体管 | 3360 亿 | [NVIDIA 技术博客](https://developer.nvidia.com/blog/inside-the-nvidia-rubin-platform-six-new-chips-one-ai-supercomputer/) | Blackwell 2080 亿 |
| 计算芯片 / SM | 2 颗 / 224 个 | 技术博客 | |
| 每颗 GPU 的芯片数 | 12（“NVIDIA + HBM4 chips”） | [NVIDIA 规格页](https://www.nvidia.com/en-us/data-center/vera-rubin-nvl72/) | 推出 2 计算 + 2 I/O + 8 HBM4 |
| HBM4 | 288 GB，8 堆栈 | 规格页；[Tom’s Hardware 展示板描述](https://tech.yahoo.com/computing/articles/nvidia-reveals-vera-rubin-superchip-103859514.html) | |
| 显存带宽 | 19.2 TB/s（规格页）；最高 22 TB/s（技术博客） | 两处 | **冲突**：页面按规格页取 19.2（规格条件注明 DSX/MaxLPS），并注明博客值 |
| NVLink 6 | 3 TB/s（规格页）；3.6 TB/s（博客） | 两处 | **冲突**：同上，取规格页 |
| NVLink-C2C | 1.8 TB/s | 规格页 | |
| NVFP4 | 50 PF 推理（稀疏）/ 35 PF 训练（稠密） | 规格页 | |
| FP8 / BF16 / TF32 | 17.5 / 4 / 2 PF（稠密） | 规格页 | |
| FP32 / FP64 | 130 / 33 TFLOPS | 规格页 | |
| Vera CPU | 88 核 176 线程，最多 1.5 TB LPDDR5X，L3 164 MB | 技术博客、规格页 | |
| 超级芯片 | 2 GPU + 1 CPU，100 PF NVFP4，576 GB HBM4 | 规格页 | |
| 计算托盘 | 2 块超级芯片（4 GPU），全液冷、无风扇无软管，装配约 5 分钟（Blackwell 约 1.5 小时以上） | 技术博客 | |
| NVL72 机架 | 72 GPU / 36 CPU，20.7 TB HBM4，1,400 TB/s，216 TB/s NVLink，3.6 EF 推理，54 TB LPDDR5X | 规格页 | 博客写 260 TB/s NVLink |
| NVLink 交换 | 每托盘 4 颗交换芯片，机架 36 颗 | 技术博客 | 推出 9 个交换托盘 |
| 冷却 | 45 °C 进水，单相直接液冷 | 规格页、技术博客 | |
| 功耗 | 1800 W（Max-Q）/ 2300 W（Max-P） | [Barrack 汇总](https://blog.barrack.ai/nvidia-rubin-specs-architecture-2026/) | **媒体报道**，NVIDIA 未公布 |
| 制程 | 台积电 3 nm | Barrack、tech-insider 等 | **媒体报道** |
| 封装 | CoWoS-L | Barrack | **媒体报道** |
| HBM4 接口 | 2048 位/堆栈 | JEDEC JESD270-4；[Wikipedia HBM](https://en.wikipedia.org/wiki/High_Bandwidth_Memory) | |
| HBM4 高度 | ≤ 775 µm | JEDEC（行业报道） | |
| 发布与交付 | CES 2026 全面量产；GTC 2026 新闻稿 | [NVIDIA 新闻稿](https://investor.nvidia.com/news/press-release-details/2026/NVIDIA-Vera-Rubin-Opens-Agentic-AI-Frontier/)；[StorageReview](https://www.storagereview.com/news/nvidia-launches-vera-rubin-architecture-at-ces-2026-the-vr-nvl72-rack)；HPCwire | 交付时间为媒体报道 |
| 前几代 | H100：800 亿、80 GB HBM3、3.35 TB/s、FP8 1.98 PF 稠密、700 W；B200：2080 亿、192 GB、8 TB/s、FP4 9 PF 稠密、1000 W；B300：288 GB HBM3e 12 层、8 TB/s、FP4 13.5 PF 稠密、1100 W | NVIDIA H100 / HGX B200 / HGX B300 规格页 | 稀疏值 ÷ 2 |

## 由公开数据推算

- 每堆栈 36 GB = 12 × 24 Gb；每堆栈 2.4 TB/s，每针 19.2e12 × 8 / 8 / 2048 = 9.4 Gb/s（按 22 TB/s 为 10.7 Gb/s）。
- 读完 288 GB：288 / 19.2 = 15 ms。
- 屋顶线：一次解码读一遍权重（NVFP4 每参数 4.5 位 = 0.5625 字节）+ 2 × 参数 × 批量 次运算；单卡保留 10% 显存给 KV 缓存（假设）。
- 液冷：Q = ṁ·c·ΔT，水按 45 °C 时 ρ = 990 kg/m³、c = 4180 J/(kg·K)。1800 W、ΔT 10 K → 2.61 L/min。

## 实物外观参考

| 部件 | 看到了什么 | 出处 | 模型怎么做 |
|---|---|---|---|
| 超级芯片板 | 板子很厚，像主板；Vera CPU 在中间，周围是 SOCAMM2 内存条；两颗 GPU 扣着大块矩形均热盖，大小与 Blackwell 相近 | Tom’s Hardware 对 GTC 展示板的描述（Yahoo 转载） | 36 × 26 cm 板（估算），两颗 GPU 在一侧，CPU 与 8 条 SOCAMM 在另一侧 |
| 连接器 | 一条长边两个 NVLink 背板连接器；另一边三个连接器（供电、PCIe、CXL 等）；没有标准插槽 | 同上 | 按此放置 |
| Rubin 封装 | 两颗计算小芯片、8 个 HBM4、一或两颗 I/O 小芯片 | 同上；NVIDIA 规格页“12 颗芯片”确认两颗 I/O | 计算芯片沿一条轴并排，每颗两侧各 2 个 HBM4，I/O 芯片放两端（**推测**） |
| Vera CPU | 多芯粒，可见接缝，旁边一颗独立 I/O 芯粒 | 同上 | 两半计算区 + 一颗 I/O 芯粒 |
| 托盘 | 无风扇、无软管、无线缆；前面板有网卡/DPU | NVIDIA 技术博客 | 托盘抽出动画，前端网卡区为示意 |
| 机架 | MGX 第三代（Oberon）机架，与 GB200/GB300 同框架 | Barrack、NVIDIA | 外形 60 × 107 × 224 cm 沿用 GB200 NVL72 的公开尺寸，托盘排列（电源/计算/交换/计算/电源）沿用 GB200，**推测** |

比例换算：没有 NVIDIA 发布的封装尺寸。以“计算芯片接近光罩极限（26 × 33 mm = 858 mm²）”为比例尺，取 32 × 26 mm（832 mm²），HBM4 堆栈取 13 × 11 mm，按照片上“均热盖与 Blackwell 大小相近”取 8.6 × 10 cm 基板。

## 没查到的内容（页面标“示意”或“推测”）

- 封装、中介层、芯片的准确尺寸和位置；I/O 芯片位置；硅桥数量。
- 各层厚度（只有 HBM4 总高有 JEDEC 上限）。
- 冷板内部结构、管路走向（页面画成并联三支路）。
- 单颗 GPU 功耗（只有媒体报道）、热量在芯片间的分配。
- 板上供电级数、电容数量。
- Vera Rubin NVL72 机架的精确托盘排列。
