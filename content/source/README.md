# V1 源池（外部输入，不随仓库分发）

本目录只放说明，不放源池大文件。转换必须显式指定源池：

```bash
KET_V1_POOL=/path/to/ket/pool/lex/2026.12.5.json node content/scripts/convert-v1-pool.mjs
# 或
node content/scripts/convert-v1-pool.mjs --input=/path/to/ket/pool/lex/2026.12.5.json
```

当前验证输入（2026-12-06，只读）：

- 版本：`2026.12.5`
- 条数：24,079
- raw：11,195,472 B
- SHA-256：`96e15af1f94750302725c7934fa0d520dd655607a0d9b58723dcab7d63c33111`

源池和转换注册表都要独立备份；注册表丢失会导致重新生成不同 eid/sid（D-061）。
