// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright (C) 2026 京羽
//
// Perceptual Volume — remap the GNOME Shell volume slider from PulseAudio's
// cubic volume to an equal-loudness (sone) scale.
//
// The implementation deliberately patches only the live output StreamSlider
// instance in the Shell process.  Input volume, the mixer's own cubic volume,
// and every other VolumeStatus indicator are left alone.
//
// GNOME Shell does not export StreamSlider, but the QuickSettings
// indicator at Main.panel.statusArea.quickSettings._volumeOutput._output
// is the OutputIndicator's live instance.  We install own methods on it
// (shadowing the prototype), then reassign its stream so the pre-bound
// notify::volume / notify::is-muted handlers in _connectStream() capture the
// new _updateVolume().  disable() removes the own methods and reassigns the
// stream again to restore the original bound handlers.

import GLib from 'gi://GLib';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Curve from './curve.js';

const PATCHED_METHODS = [
    '_sliderChanged',
    '_updateVolume',
    'getLevel',
    'getIcon',
];

export default class PerceptualVolumeExtension extends Extension {
    enable() {
        this._settings = this.getSettings();
        this._settingsChangedId = this._settings.connect('changed',
            () => this._onSettingsChanged());
        this._patches = [];

        const quickSettings = Main.panel.statusArea?.quickSettings;
        this._patchSlider(quickSettings?._volumeOutput?._output);
    }

    disable() {
        if (this._settingsChangedId) {
            this._settings.disconnect(this._settingsChangedId);
            this._settingsChangedId = 0;
        }

        for (const patch of this._patches)
            this._unpatchSlider(patch);
        this._patches = [];

        this._settings = null;
    }

    _getExponent() {
        switch (this._settings?.get_string('curve')) {
        case 'cubic':
            return Curve.CUBIC_EXPONENT;
        case 'custom':
            return this._settings.get_double('exponent');
        case 'perceptual':
        default:
            return Curve.PERCEPTUAL_EXPONENT;
        }
    }

    _onSettingsChanged() {
        for (const {slider} of this._patches) {
            if (slider._stream)
                slider._updateVolume();
        }
    }

    _patchSlider(slider) {
        if (!slider || this._patches.some(p => p.slider === slider))
            return;

        const ext = this;
        const patch = {slider, own: {}};

        for (const name of PATCHED_METHODS)
            patch.own[name] = Object.getOwnPropertyDescriptor(slider, name);

        // --- slider moved by user, scroll wheel, or keyboard -----------------
        slider._sliderChanged = function () {
            if (!this._stream)
                return;

            const value = this.slider.value;
            const fraction = Curve.sliderToVolumeFraction(value, ext._getExponent());
            const volume = fraction * this._control.get_vol_max_norm();
            const prevMuted = this._stream.is_muted;
            let volumeChanged;

            if (volume < 1) {
                volumeChanged = this._stream.set_volume(0);
                if (!prevMuted)
                    this._stream.change_is_muted(true);
            } else {
                volumeChanged = this._stream.set_volume(volume);
                if (prevMuted)
                    this._stream.change_is_muted(false);
            }

            if (volumeChanged)
                this._stream.push_volume();

            if (volumeChanged && !this._notifyVolumeChangeId && !this._inDrag) {
                this._notifyVolumeChangeId = GLib.timeout_add_once(
                    GLib.PRIORITY_DEFAULT, 30, () => {
                        this._notifyVolumeChange();
                        this._notifyVolumeChangeId = 0;
                    });
                GLib.Source.set_name_by_id(this._notifyVolumeChangeId,
                    '[gnome-shell] this._notifyVolumeChangeId');
            }
        };

        // --- mixer volume changed from anywhere else ------------------------
        slider._updateVolume = function () {
            if (!this._stream)
                return;

            const muted = this._stream.is_muted;
            const fraction = this._stream.volume / this._control.get_vol_max_norm();

            this._changeSlider(muted
                ? 0
                : Curve.volumeFractionToSlider(fraction, ext._getExponent()));
            this.iconLabel = muted ? _('Unmute') : _('Mute');
            this._updateIcon();
            this.emit('stream-updated');
        };

        // --- level used by the on-screen display and the quick-settings bar -
        slider.getLevel = function () {
            if (!this._stream)
                return null;

            const fraction = this._stream.volume / this._control.get_vol_max_norm();
            return Curve.volumeFractionToSlider(fraction, ext._getExponent());
        };

        // --- panel icon: thresholds are in perceived-loudness units ---------
        slider.getIcon = function () {
            if (!this._stream)
                return null;

            const volume = this._stream.volume;
            let n = 0;

            if (!this._stream.is_muted && volume > 0) {
                const fraction = volume / this._control.get_vol_max_norm();
                const level = Curve.volumeFractionToSlider(
                    fraction, ext._getExponent());

                n = Math.ceil(3 * level);
                n = Math.clamp(n, 1, this._icons.length - 1);
            }

            return this._icons[n];
        };

        this._patches.push(patch);

        // _connectStream() has already bound the original _updateVolume to
        // notify::is-muted and notify::volume.  Reassign the stream to
        // disconnect those handlers and reconnect them with our methods.
        if (slider._stream)
            slider.stream = slider._stream;
    }

    _unpatchSlider(patch) {
        const {slider, own} = patch;

        for (const name of PATCHED_METHODS) {
            if (own[name])
                Object.defineProperty(slider, name, own[name]);
            else
                delete slider[name];
        }

        // Restore handlers bound by _connectStream() to the prototype methods.
        if (slider._stream)
            slider.stream = slider._stream;
    }
}
