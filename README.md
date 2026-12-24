# 感知音量（Perceptual Volume）

GNOME Shell 51 扩展：把**快速设置面板**的音量条从 GNOME/PulseAudio 的“三次音量”改为近似按主观响度（sone）等距的映射。输入音量、底层混音器数值和 100% 以上的增强逻辑都不变。

![音量映射对比](docs/volume-curve.png)

## 1. GNOME 原生映射是什么？

设音量条位置为 `p`（0–1，1 为 100%），底层线性音量为 `v`：

```
v = p                       # GNOME 直接把滑条位置当线性音量
幅度增益 A = v³              # PulseAudio 的 cubic volume
dB = 20·log10(A) = 60·log10(p)
```

按 Stevens 幂律，主观响度（sone）与幅度约成 0.6 次方：

```
L ∝ A^0.6 = (p³)^0.6 = p^1.8
```

所以原生音量条**按主观响度看是 1.8 次方**：高音量端每动一点，响度变化很大；低音量端则迅速掉到听不见。例如 10% 位置只有 −60 dB（约 1.6% 响度），20% 是 −41.9 dB（约 5.5% 响度）。这就是“高音量调一点变化就很多，低音量一下就没声音”的来源。

100% 以上（允许增强时）GNOME 仍是 `v = p`、增益 `v³`，最大线性音量约为 1.525 倍。

## 2. 本扩展的映射

默认“感知响度”模式让主观响度与音量条位置成正比：

```
A = p^(5/3)                 # 因为 L ∝ A^0.6，所以 L ∝ p
v = A^(1/3) = p^(5/9)       # 写入 PulseAudio 的线性音量
p = v^(9/5) = v^1.8         # 反向：外部改动音量时同步音量条
dB = 20·log10(A) = (100/3)·log10(p)
```

| 音量条位置 p | GNOME 原生 dB | GNOME 原生 sone | 本扩展线性音量 v | 本扩展 dB | 本扩展 sone |
|---:|---:|---:|---:|---:|---:|
| 5% | −78.1 | 0.005 | 0.189 | −43.4 | 0.050 |
| 10% | −60.0 | 0.016 | 0.278 | −33.3 | 0.100 |
| 20% | −41.9 | 0.055 | 0.409 | −23.3 | 0.200 |
| 30% | −31.4 | 0.115 | 0.512 | −17.4 | 0.300 |
| 50% | −18.1 | 0.287 | 0.680 | −10.0 | 0.500 |
| 70% | −9.3 | 0.526 | 0.820 | −5.2 | 0.700 |
| 90% | −2.8 | 0.827 | 0.943 | −1.5 | 0.900 |
| 100% | 0.0 | 1.000 | 1.000 | 0.0 | 1.000 |

- 100% 以上保持 GNOME 原生的 `v = p`（即增强区仍是三次增益），避免改变最大输出能力和原有的削波风险。
- 另提供“三次音量（GNOME 默认）”和“自定义指数”（幅度增益 = p^指数，指数范围 0.5–4.0）两种模式，可在扩展设置里切换并即时生效。
- 面板图标档位和 Shell 自己弹出的音量提示（例如在面板图标上滚动）也使用感知后的档位。

## 3. 安装与启用

### 方式 A：克隆源码后一键安装

```bash
git clone https://github.com/JingYu520626/gnome-perceptual-volume.git
cd gnome-perceptual-volume
./install.sh
```

脚本会复制到 `~/.local/share/gnome-shell/extensions/perceptual-volume@jingyu.local`，编译 GSettings schema，并把扩展写入 GNOME 的启用列表。安装后需要**注销并重新登录**。

### 方式 B：直接安装扩展包

仓库内的 `dist/perceptual-volume@jingyu.local.shell-extension.zip` 已包含运行所需的全部文件：

```bash
gnome-extensions install --force dist/perceptual-volume@jingyu.local.shell-extension.zip
```

也可以下载 zip 后用“扩展”应用安装。之后注销并重新登录，再在扩展应用中启用“感知音量”。

GNOME Shell 51 只在会话启动时扫描扩展目录，且会缓存 ESM 模块，因此：

- **新装或改过 JS 代码后必须注销重新登录**（Wayland 下不要重启 gnome-shell 进程）。
- 只禁用再启用不会重新加载改过的 JS。
- 启用后可打开“扩展”应用或运行 `gnome-extensions prefs perceptual-volume@jingyu.local` 设置曲线。

系统要求：GNOME Shell 51、`gjs`、`glib-compile-schemas`；`metadata.json` 目前只声明了 shell-version 51，升级到 GNOME 52 后需要修改这一项再测试。

## 4. 设置

图形界面：扩展应用的偏好设置 → “响度曲线”。

命令行（`--schemadir` 指向扩展的 `schemas/`）：

```bash
S=~/.local/share/gnome-shell/extensions/perceptual-volume@jingyu.local/schemas

gsettings --schemadir "$S" set org.gnome.shell.extensions.perceptual-volume curve perceptual
gsettings --schemadir "$S" set org.gnome.shell.extensions.perceptual-volume curve cubic
gsettings --schemadir "$S" set org.gnome.shell.extensions.perceptual-volume curve custom
gsettings --schemadir "$S" set org.gnome.shell.extensions.perceptual-volume exponent 1.5
```

- `curve=perceptual`：默认，`k = 5/3`。
- `curve=cubic`：原生行为（`k = 3`，`v = p`）。
- `curve=custom`：用 `exponent` 作为幅度曲线的 `k`；`k=5/3` 为感知映射，`k=3` 为原生映射。

## 5. 实测记录

在 Fedora 45 / GNOME Shell 51.2 / Wayland、默认输出上通过运行中的 Shell 做了数值与集成实测（`slider.value`、`stream.volume / get_vol_max_norm()`）：

| 操作 | 结果 |
|---|---|
| 音量条设为 50% | 线性音量 0.680389（−10.0 dB），图标 medium |
| 音量条设为 20% | 线性音量 0.408951，图标 low |
| 音量条设为 90% | 线性音量 0.943146，图标 high |
| `pactl` 设 50% | 音量条自动回到 0.287175 |
| `pactl` 设 10% | 音量条 0.015846 |
| `curve=cubic`（当前 v=0.65） | 音量条 0.649994（恢复一一对应） |
| `curve=custom, exponent=1.0` | 音量条 0.274617（v³） |
| `curve=custom, exponent=2.0` | 音量条 0.524039 |
| 开启 100% 以上增强 | 最大档 1.52522；p=1.2 → v=1.2（overamplified 图标） |
| 音量条拖到 0 | 流被静音；再拖到 50% 自动解除静音 |
| 禁用扩展 | 原方法恢复，音量条回到 v=0.649994 |
| 偏好设置窗口 | 正常打开、可切换曲线 |

## 6. 限制（请先读）

1. **这是整体音量的标量响度补偿，不是频率相关的听阈曲线。** 人耳对低频/高频的敏感度随音量变化（ISO 226 等响曲线），要真正补偿“小音量时低音消失、高音刺耳”需要分频 EQ/DSP。单靠一个总增益无法做到；本扩展实现的是“等响度步进”近似，模型取 1 kHz 平均听者的 Stevens 指数 0.6，不针对个人听力。
2. **只改快速设置里的输出音量条。** 输入麦克风音量、`gnome-volume-control`/Sound 设置面板、`pactl`/`wpctl` 仍显示底层线性音量，因此它们显示的百分比会与快速设置音量条的位置不同（例如快速设置 46% 对应 Sound 面板 65%）。这是预期行为。
3. **键盘/耳机上的音量键没有重映射。** 它们由 `gnome-settings-daemon` 的 media-keys 直接以线性步长改音量；音量变化后本扩展的滑条会按反向关系跟上，但按键本身的步长仍是线性的，其 OSD 也由该守护进程直接给出，不经过本扩展。若要连按键一起改，需要额外的按键拦截/替换守护进程，超出本扩展范围。
4. **100% 以上的增强区与原厂相同**（`v=p`），所以在 100% 处感知斜率会有一个折点。
5. 本扩展只作用于当前 Shell 会话的 quick-settings 输出滑条实例；如果未来 GNOME 重构了 `QuickSettings._volumeOutput` 的路径或 `StreamSlider` 的方法名，需要跟着改。
6. 实测只覆盖默认输出；切换多个输出设备时 `_volumeOutput` 会跟随当前活动流，代码按此设计，但未做多设备遍历测试。

## 7. 文件

- `LICENSE`：GNU GPL v2 许可证全文；项目以 `GPL-2.0-or-later` 授权，源码文件顶部均带 SPDX 标识。
- `install.sh`：从源码安装、编译 schema、写入启用列表。
- `metadata.json`：扩展 UUID、名称、设置 schema。
- `curve.js`：纯数学映射（无 GNOME 依赖，可用 Node 单独测试）。
- `extension.js`：在运行中的输出滑条实例上覆盖正向/反向映射、图标档位和 OSD 档位；`disable()` 原样恢复。
- `prefs.js`：中文偏好设置窗口（曲线选择、自定义指数）。
- `schemas/`：GSettings schema（`curve`、`exponent`）与编译产物。
- `tools/plot_curve.py`、`docs/volume-curve.png`：对比图及生成脚本。
- `dist/perceptual-volume@jingyu.local.shell-extension.zip`：可直接安装的扩展包。

## 8. 卸载

```bash
gnome-extensions disable perceptual-volume@jingyu.local
rm -rf ~/.local/share/gnome-shell/extensions/perceptual-volume@jingyu.local
```

然后注销登录。dconf 里的设置可留可清：

```bash
gsettings --schemadir ~/.local/share/gnome-shell/extensions/perceptual-volume@jingyu.local/schemas \
  reset-recursively org.gnome.shell.extensions.perceptual-volume
```

（要先在删除目录前执行 reset；否则 schema 文件已删，只能等下次安装后再清。）

## 9. 许可证

本项目以 [GPL-2.0-or-later](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html) 授权，许可证全文见 [LICENSE](LICENSE)。

这是自由软件：你可以再分发和/或修改它，但必须遵守 GNU 通用公共许可证的条款；本程序不提供任何担保。GNOME Shell 本身也以 GPL-2.0-or-later 授权，扩展运行时直接导入其模块，因此采用相同协议。
