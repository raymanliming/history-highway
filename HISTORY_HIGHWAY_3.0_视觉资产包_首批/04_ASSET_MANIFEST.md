# ASSET MANIFEST｜首批资产清单

状态说明：本包先交付生成提示词与集成规范。由于本次图片生成服务失败，以下图片文件尚未生成；WB AI 不得假设这些文件已经存在。

| asset_id | 目标文件名 | 对应内容 | 比例 | 状态 |
|---|---|---|---|---|
| A01 | A01_western_zhou_enfeoffment.webp | 西周分封仪式 | 16:9 | MISSING_ASSET |
| A02 | A02_kinship_network.webp | 宗法与封国关系 | 16:9 | MISSING_ASSET |
| A03 | A03_spring_autumn_warring_states.webp | 春秋战国格局 | 16:9 | MISSING_ASSET |
| A04 | A04_qin_commandery_county.webp | 秦代郡县治理 | 16:9 | MISSING_ASSET |
| A05 | A05_enfeoffment_vs_commandery.webp | 分封制与郡县制对照 | 16:9 | MISSING_ASSET |
| B01 | B01_han_changan_departure.webp | 汉代长安与使团准备 | 16:9 | MISSING_ASSET |
| B02 | B02_zhang_qian_mission.webp | 张骞出使西域 | 16:9 | MISSING_ASSET |
| B03 | B03_oasis_trade_exchange.webp | 绿洲商旅交流 | 16:9 | MISSING_ASSET |
| B04 | B04_silk_road_route_base.webp | 丝绸之路路线底图 | 16:9 | MISSING_ASSET |
| B05 | B05_two_way_exchange.webp | 多方向文化交流 | 16:9 | MISSING_ASSET |

## 接入要求
- 文件生成后按目标文件名放入对应样板目录。
- 建议统一导出 WebP，质量 82–90；地图底图与细节图可保留 PNG。
- 每张图片补充最终 alt 文本，并由课程内容负责人审核。
- `MISSING_ASSET` 只有在文件真实存在并完成检查后才能改为 `READY`。
