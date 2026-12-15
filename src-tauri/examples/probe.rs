//! Hardware probe for development: `cargo run --example probe [rumble]`.
//! Prints detection, battery and ~3 s of XInput input. Read-only, except an
//! optional 250 ms rumble through XInputSetState.

#[cfg(windows)]
fn main() {
    use gp100_companion_lib::device::{model, pnp, xinput};
    use std::time::{Duration, Instant};

    let nodes = pnp::snapshot();
    let plain: Vec<_> = nodes.iter().map(|n| n.node.clone()).collect();
    let det = model::classify(&plain);
    println!("detection: {}", serde_json::to_string_pretty(&det).unwrap());
    for n in nodes.iter().filter(|n| n.bt_battery.is_some()) {
        println!("bt battery {}% on {}", n.bt_battery.unwrap(), n.node.instance_id);
    }
    println!("guide api (XInputGetStateEx #100): {}", xinput::guide_api_available());
    let slot = (0..4).find(|&s| xinput::read(s).is_some());
    println!("xinput slot: {slot:?}");
    let Some(slot) = slot else { return };
    println!(
        "battery: {}",
        serde_json::to_string(&model::interpret_battery(det.mode_id.as_deref(), xinput::battery(slot), None)).unwrap()
    );
    if std::env::args().any(|a| a == "rumble") {
        println!("rumble 250 ms");
        let on = xinput::set_vibration(slot, 30000, 30000);
        std::thread::sleep(Duration::from_millis(250));
        let off = xinput::set_vibration(slot, 0, 0);
        println!("XInputSetState ok: on={on} off={off}");
    }
    let secs: u64 = std::env::args().filter_map(|a| a.parse().ok()).next().unwrap_or(3);
    let start = Instant::now();
    let (mut polls, mut changes, mut last) = (0u32, 0u32, u32::MAX);
    let mut seen = std::collections::BTreeSet::new();
    let mut last_print = Instant::now();
    let mut last_btn = 0u16;
    let (mut lmax, mut rmax, mut ltmax, mut rtmax) = (0i32, 0i32, 0u8, 0u8);
    while start.elapsed() < Duration::from_secs(secs) {
        if let Some(r) = xinput::read(slot) {
            polls += 1;
            if r.packet != last {
                changes += 1;
                last = r.packet;
            }
            let g = r.gamepad;
            for b in model::pressed_buttons(g.wButtons.0) {
                seen.insert(b);
            }
            if g.wButtons.0 != last_btn {
                println!("{:>7} ms buttons {:04X} {:?}", start.elapsed().as_millis(), g.wButtons.0, model::pressed_buttons(g.wButtons.0));
                last_btn = g.wButtons.0;
            }
            lmax = lmax.max((g.sThumbLX as i32).abs()).max((g.sThumbLY as i32).abs());
            rmax = rmax.max((g.sThumbRX as i32).abs()).max((g.sThumbRY as i32).abs());
            ltmax = ltmax.max(g.bLeftTrigger);
            rtmax = rtmax.max(g.bRightTrigger);
            if last_print.elapsed() >= Duration::from_millis(5000) {
                println!(
                    "pkt {} btn {:04X} LT {} RT {} L ({},{}) R ({},{})",
                    r.packet, g.wButtons.0, g.bLeftTrigger, g.bRightTrigger, g.sThumbLX, g.sThumbLY, g.sThumbRX, g.sThumbRY
                );
                last_print = Instant::now();
            }
        }
        std::thread::sleep(Duration::from_millis(4));
    }
    println!("max |L| {lmax} |R| {rmax} LT {ltmax} RT {rtmax}");
    let s = start.elapsed().as_secs_f32();
    println!("poll {:.0} Hz, packet changes {:.0}/s, buttons seen: {:?}", polls as f32 / s, changes as f32 / s, seen);
}

#[cfg(not(windows))]
fn main() {}
