#!/usr/bin/env bash
# 备用方案：如果你不想用云端 setup-gradle，想在本机（或改用 ./gradlew 的 CI）出包，
# 先装好 gradle（brew install gradle / sdkman / choco install gradle），
# 然后在 android/ 目录跑这个脚本，它会生成完整的 gradle/wrapper/ 文件，
# 之后就能用 ./gradlew assembleDebug 离线出包。
set -e
cd "$(dirname "$0")/../android"
echo ">> 当前 gradle 版本:"; gradle -v
gradle wrapper --gradle-version 8.7
echo ">> 已生成:"
ls -l gradle/wrapper/
echo ">> 现在可执行:  ./gradlew assembleDebug"
