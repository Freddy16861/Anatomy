# 参考记录：人工心脏 LVAD（Abbott HeartMate 3）

调研时间：2026-11-12（定时任务，无人值守）。数字以下列来源为准；有冲突的列出各方说法与取值理由。

## 数据表

| 项目 | 取值 | 来源 | 备注 |
|---|---|---|---|
| 转速范围 | 3,000–9,000 rpm，显示 ±100 rpm | Abbott《HeartMate 3 LVAD pump parameters》临床参数表 | 只能由 System Monitor / HeartMate Touch 修改 |
| 典型设置 | 4,800–6,500 rpm、4–6 L/min；常见 5,000–6,000 rpm | RCEM Learning LVAD 模块、临床参考表 | 本页运行点取 5,400 rpm |
| 人工脉动 | ≥ 4,000 rpm 启用，每分钟 30 次，与心跳不同步 | Abbott 参数表 | |
| 人工脉动程序 | 每 2 s：比设定低 2,000 rpm 0.15 s，再升 4,000 rpm 0.20 s，回到设定 | PMC 综述（PMC9106934） | 不改变平均净流量；本页模型平均流量变化 < 5% |
| PI | 1–10 | Abbott 参数表 | 本页 PI =（最大 − 最小）/ 平均，算法不同 |
| 低流量报警 | 2.5 L/min | Abbott 参数表 | |
| 最大流量 | 10 L/min（另一说 2.5–10 L/min） | 综述与报道 | |
| 泵尺寸 | 直径 50.3 mm，含流入套管高 55.8 mm，重 200 g | Medical Device Network「HeartMate III heart pump」 | 建模外形按此 |
| 悬浮方式 | 全磁悬浮、无轴承电机、主动磁悬浮、宽血流缝隙 | J Thorac Dis「The momentum of HeartMate 3」、设计论文摘要（Bourque 等） | 缝隙“0.5 mm”未在本次调研中找到出处，标为示意 |
| 电池 | 14 V 锂离子，两块同时供电，最长 17 h，充电 4 h | University of Iowa《Emergency Care for the HeartMate 3 Patient》等医院急救指南 | 单块容量由此反推约 43 Wh（推算） |
| 功率 | ≥ 10.0 W 应上报（说明常态是个位数瓦） | 医院 LVAD 指南 | 本页模型典型 3.8 W |
| 控制器 | 显示转速 / 流量 / PI / 功率；内置备用电池；报警 | Abbott 患者指南《Guide to understanding your LVAD》 | 外形尺寸未查到，示意 |
| FDA | 2017-08 过渡到移植；2018 终点治疗 | DAIC 2017 报道；Abbott | |
| MOMENTUM 3 最终报告 | 1,028 人；泵血栓 1.4% 对 13.9%；两年换泵 2.3% 对 11.3% | NEJM 2019（DOI 10.1056/NEJMoa1900486）及 DAIC、UChicago 报道 | 两年生存率报道不一（79% 对 76.7% / 82.8% 对 76.2%），页面未把它作为主读数；试验由 Abbott 资助 |
| HVAD | 2021-06-03 停止分销和销售；神经系统不良事件与死亡率偏高 | Medtronic 产品页、MedTech Dive | |
| HVAD 参数 | 160 g；1,800–4,000 rpm | 综述表（PMC4511683 等） | |
| HeartMate II | 6,000–15,000 rpm；重量 280 / 290 / 375 / 390 g 各说不一 | 综述表、Wiki Journal Club | 取 290 g 并在页面注明范围 |
| HeartMate XVE | 1,150 g | 综述比较表 | 造型为示意 |

## 实物外观参考

- **泵体**：公开产品照显示一个扁圆柱形抛光钛泵，上盖略呈圆顶，侧面伸出带螺纹锁环的流出口，底部是较粗的流入套管，侧下方伸出导线并有黑色护套。本页按 50.3 mm 直径、55.8 mm 总高建模；上盖弧度、出口锁环与导线护套为目测示意，没有在照片上量取尺寸。
- **流入套管**：资料提到 HeartMate 系列使用烧结钛表面，本页用颗粒纹理表示；伸入左心室深度取 20 mm（示意）。
- **心尖缝合环**：带毡垫的环和锁扣，按手术描述示意。
- **人工血管**：白色编织涤纶 + 带关节的防弯折护套（产品照常见），直径 14 mm 为示意。
- **体外设备**：控制器挂在腰带上，两块电池在腋下枪套式背带中（患者指南插图）；外形尺寸均为示意。
- 没有找到可用的三视图或公开 CAD；泵是回转体，按直径与高度建模，未做描图（与飞机 / 车辆类案例不同）。

## 没查到 / 用通用设计补上的内容

- 泵内部：定子齿数、线圈布置、位置传感器、转子叶片数与形状、蜗壳截面、二次流通道——按“中心进流、空心转子、上置叶片、外圈定子、切向出口”的公开描述示意。
- H-Q 曲线与效率：无厂家公开曲线，用二次式标定（见 README）。
- 转子质量、磁刚度、控制增益：示意值，只用来演示负刚度 + 主动控制的原理。
- 心脏、血管与人体：示意解剖，大小按扩张性心肌病的大致量级。

## 链接

1. https://www.cardiovascular.abbott/content/dam/cv/cardiovascular/hcp/education-training/heart-failure/documents/hf-heartmate3-lvad-pump-parameters.pdf
2. https://pmc.ncbi.nlm.nih.gov/articles/PMC9106934
3. https://www.medicaldevice-network.com/projects/heartmate-iii-heart-pump/
4. https://jtd.amegroups.org/article/view/17467/html
5. https://www.healthcare.uiowa.edu/marcom/uihc/heart_vascular_center/Emergency-Care-for-the-HeartMate-3-Patient.pdf
6. https://cardiovascular.abbott/content/dam/bss/divisionalsites/cv/pdf/guides/hf-hm3-guide-to-understanding-lvad.pdf
7. https://www.dicardiology.com/product/abbott-receives-fda-approval-heartmate-3-left-ventricular-assist-system
8. https://www.dicardiology.com/content/heartmate-3-pump-shows-superior-outcomes-advanced-heart-failure
9. https://www.medtechdive.com/news/medtronic-pulls-heartware-hvad-pump-from-market-amid-recalls-patient-death/601212/
10. https://pmc.ncbi.nlm.nih.gov/articles/PMC4511683
11. https://www.rcemlearning.co.uk/modules/left-ventricular-assist-devices-in-the-ed/lessons/patient-assessment-2/topic/normal-parameters-of-an-lvad/
12. https://www.frontiersin.org/journals/physiology/articles/10.3389/fphys.2025.1730883/full （HM3 的 H-Q 曲线较陡，定性参考）
