# 日耗 · 每日成本

日耗把整批买入的物品按实际用量计入每天的开销，再加上当天的餐费和按周期分摊的费用。支持在浏览器和 Android 手机上使用。

例如，一盒咖啡有 20 包，售价 60 元。今天喝了 2 包，库存减少 2 包，今天的咖啡成本是 6 元。午餐再花 18 元，这两项合计 24 元。

## 使用方法

1. 在「库存」添加物品，填写价格、数量和每次用量。可以设置低库存提醒，买到新的一批后直接补货。
2. 在「今日」给每日项目打卡，按需记录其他物品的消耗。饮食可以按早餐、午餐、晚餐和加餐分别记，也可以只记全天总额。漏记时可以回到对应日期补录。
3. 在「统计」查看成本趋势、月度餐饮分布和日均开销，也可以设置每日提醒。

**数据保存在当前浏览器或应用的本地存储中。** 换设备、清理浏览器数据或卸载应用前，请先在「统计」中导出 JSON 备份。之后可用「导入恢复」迁移记录。

## 本地运行

项目使用 React 19、TypeScript、Vite、Tailwind CSS 4 和 Capacitor 8。建议使用 Node.js 22 和 npm。

```sh
git clone https://github.com/my-sum/exe-plan.git
cd exe-plan
npm ci
npm run dev
```

打开终端中 Vite 显示的本地地址。运行 `npm run build` 可执行类型检查并生成 `dist/`，再用 `npm run preview` 预览构建结果。

## 构建 Android 调试包

安装 JDK 21 和 Android SDK Platform 36，配置好 `JAVA_HOME` 和 `ANDROID_HOME`。首次构建前先在项目根目录执行 `npm ci`。

```sh
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

Windows PowerShell 下将最后一行换成 `.\gradlew.bat assembleDebug`。生成的 APK 位于 `android/app/build/outputs/apk/debug/app-debug.apk`。

Windows 用户也可以修改 [build-apk.ps1](build-apk.ps1) 开头的 JDK 和 SDK 路径，在项目根目录运行 `.\build-apk.ps1`。脚本会把调试包复制到 `release/daily-cost-android16.apk`。

## 相关文件

- [成本计算](src/utils/calculations.ts) 包含单次消耗、周期分摊和餐饮统计的计算逻辑。
- [数据管理](src/store/useDailyCostStore.ts) 负责打卡、补货、饮食记录和本地存储。
- [饮食录入交互原型](reports/diet-quick-entry-demo.html) 可下载到本地，用浏览器直接打开体验。
