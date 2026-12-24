// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 京羽

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

const CURVES = ['perceptual', 'cubic', 'custom'];

export default class PerceptualVolumePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        window.set_default_size(680, 720);
        window.search_enabled = true;

        const page = new Adw.PreferencesPage({
            title: '音量',
            icon_name: 'audio-volume-high-symbolic',
        });
        window.add(page);

        const mappingGroup = new Adw.PreferencesGroup({
            title: '音量条映射',
            description: '修改会立即作用于快速设置音量条、面板图标和音量提示。',
        });
        page.add(mappingGroup);

        const curveRow = new Adw.ComboRow({
            title: '响度曲线',
            subtitle: '让音量条上等长的行程产生近似相同的听感变化',
            model: Gtk.StringList.new([
                '感知响度（sone）',
                '三次音量（默认）',
                '自定义指数',
            ]),
        });
        curveRow.set_selected(Math.max(0, CURVES.indexOf(settings.get_string('curve'))));
        curveRow.connect('notify::selected', () => {
            const curve = CURVES[curveRow.get_selected()] ?? 'perceptual';
            if (settings.get_string('curve') !== curve)
                settings.set_string('curve', curve);
        });
        mappingGroup.add(curveRow);

        const exponentRow = new Adw.SpinRow({
            title: '自定义幅度指数',
            subtitle: '幅度增益 = 音量条位置^指数；5/3 为感知映射，3 为 GNOME 原生三次映射。',
            digits: 2,
            adjustment: new Gtk.Adjustment({
                lower: 0.5,
                upper: 4.0,
                step_increment: 0.05,
                page_increment: 0.5,
                value: settings.get_double('exponent'),
            }),
        });
        settings.bind('exponent', exponentRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        mappingGroup.add(exponentRow);

        const syncSensitivity = () => {
            exponentRow.set_sensitive(settings.get_string('curve') === 'custom');
        };
        syncSensitivity();
        const curveChangedId = settings.connect('changed::curve', syncSensitivity);

        window.connect('close-request', () => {
            settings.disconnect(curveChangedId);
        });

        const aboutGroup = new Adw.PreferencesGroup({title: '说明'});
        const label = new Gtk.Label({
            label:
                'GNOME/PulseAudio 把音量条位置 p 直接当作线性音量 v，最终幅度增益为 v³，' +
                '所以主观响度约按 p^1.8 变化：高音量端每动一点都很明显，而 10% 位置只有 ' +
                '−60 dB，几乎听不见。\n\n' +
                '感知模式让主观响度与音量条位置成正比（sone 线性）：幅度增益 = p^(5/3)。' +
                '此时 50% 约为 −10 dB（原生为 −18 dB），20% 约为 −23 dB（原生为 −42 dB）。' +
                '100% 以上的增强区沿用 GNOME 原来的三次映射，以免改变最大增益。\n\n' +
                '限制：这是只针对整体音量的标量响度补偿。真正的等响曲线（ISO 226）与频率有关，' +
                '低频和高频的听感补偿需要 EQ/DSP，单靠增益无法实现；因此它实现的是' +
                '“等响度步进”，不是对个人听阈的精确建模。键盘音量键由 gnome-settings-daemon ' +
                '直接调节线性音量，不经过本扩展的映射；系统设置的声音面板和 pactl/wpctl 显示的' +
                '也仍是底层线性音量，所以其百分比会与快速设置音量条的位置不同。',
            wrap: true,
            xalign: 0,
            margin_top: 12,
            margin_bottom: 12,
            margin_start: 12,
            margin_end: 12,
        });
        label.add_css_class('dim-label');
        aboutGroup.add(label);
        page.add(aboutGroup);
    }
}
