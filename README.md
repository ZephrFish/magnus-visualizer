# MAGNUS Setup Builder

Independent Secretlab MAGNUS Pro desk configurator. Choose from the four desk sizes, adjust the height and finish, and inspect the interactive tray. M2 adds nine monitor layouts, editable generic screens, articulated arm previews, and a clamp cutaway for the Single, Dual, Heavy Duty, and Vertical Stand mounts. The MAGNUS Desk Riser is the first M3 accessory.

- [M0 findings and open questions](research/m0/FINDINGS.md)
- [Product registry](research/m0/catalog.tsv) and [observed SKU identifiers](research/m0/observed-skus.tsv)
- [Dimensional evidence](research/m0/specifications.tsv) and [compatibility](research/m0/compatibility.tsv)
- [Bundle contents](research/m0/bundle-components.tsv), [market checks](research/m0/regions.tsv), and [source index](research/m0/sources.tsv)
- [Asset and license audit](research/m0/ASSET_AUDIT.md)
- [Implementation plan](research/m0/IMPLEMENTATION_PLAN.md)

## Run locally

Requires Node.js 22.12 or newer and a WebGL 2 browser for the 3D preview.

```sh
npm ci
npm run dev
```

Run `npm test` for the numerical and persistence tests and `npm run build` for the production bundle. Vite builds the static app to `dist/`.

The desk envelope, height and nominal rear cover depth come from Secretlab's published drawing. Tray envelope values come from Secretlab support. The [revised assembly guide](https://assets.secretlab.co/assets/secretlab-magnus-pro-assembly-guide-and-user-manual-2mbp-v2-en.pdf#page=9), [replacement-parts drawing](https://assets.secretlab.co/assets/magnus-pro-troubleshooting-guide-en.pdf#page=4), [black tray detail](https://images.secretlab.co/theme/common/magnus-pro-accessory-slides-power-strip.jpg), and [Pure White tray detail](https://images.secretlab.co/theme/common/pw-cable-management-bundle-white-lg.jpg) guide the visible construction. The leg profiles, foot dimensions, hinge travel, slot width, internal tray details, outlet and XXL brace still need measurements. The tray preview does not establish physical clearance.

Saved setups are stored in the current browser. Export a setup as JSON to move it between browsers or machines. Existing M1 files open as desk-only setups in M2.

The mounts use the documented [Single](https://assets.secretlab.co/assets/magnus-pro-usermanual_secretlabmagnussinglemonitorarm_en_220615_expanded.pdf#page=2), [Dual](https://assets.secretlab.co/assets/magnus-pro-usermanual_secretlabmagnusdualmonitorarm_en_220615_expanded.pdf#page=2), [Heavy Duty](https://assets.secretlab.co/assets/secretlab-magnus-monitor-arm-heavy-duty-edition-assembly-guide-en.pdf#page=2), and [Vertical Stand](https://assets.secretlab.co/assets/secretlab-magnus-vertical-monitor-stand-assembly-and-user-manual-en.pdf#page=3) mounting arrangements. The clamps grip the fixed rear edge of the desktop beside the hinged cover. The models use published reach and VESA limits, the documented vertical connectors, and estimates for hardware contours, individual link lengths, joint axes, and lid clearance. The layouts are starting poses. They still require clearance checks before installation.

Drag the desktop to change height and the lid to open or close it. Drag a screen to reposition it while the arm follows. Select **Slide mount** and drag a screen sideways to move its clamp and attached monitors along the rear edge. For individual adjustments, open **Monitor settings → Fine adjustments**. In that mode, drag a clamp along its mounting edge, an arm link to adjust its joints, the screen to swivel or tilt, or its green corner to rotate. The preview checks for contact along the movement path.

The [Secretlab patent application](https://patents.google.com/patent/US20230400146A1/en) illustrates the two-link joint and tapered lower jaw. It gives example ranges and angles but lacks production pivot spacing and VESA offsets. A [Heavy Duty owner measurement](https://www.reddit.com/r/secretlab/comments/1jhl6sx/secretlab_magnus_monitor_arm_heavy_duty_edition/) suggests about 80–88 mm of lower clamp inset, with differing reports and measurement references. This is supplementary evidence. The Heavy Duty [product page](https://secretlab.co/products/magnus-heavy-duty-monitor-arm) lists 530 mm of reach, which the preview uses. The [assembly guide](https://assets.secretlab.co/assets/secretlab-magnus-monitor-arm-heavy-duty-edition-assembly-guide-en.pdf) lists 515.7 mm. Collision checks use simplified hardware geometry and an estimated 29 mm VESA tilt-axis standoff. Actual clearances depend on the hardware and monitor housing.

### MAGNUS Desk Riser

The original parametric model uses the published 868 × 294 × 154 mm envelope, 560 mm between the columns, and the 124 mm top and 102 mm underside datums. The front and side drawing views yield approximate column width and depth of 50 × 80 mm and about 99 mm of rear overhang, using the labeled widths for scale. The installation drawing seats the rear of each column against the fixed desktop edge and shows the jaw wrapping underneath. Clamp contours, pad dimensions and bevels remain estimates. [Secretlab assembly guide](https://assets.secretlab.co/assets/english_secretlab_magnus_desk_riser_assembly_20231023.pdf#page=1)

Drag the riser to reposition it. Up to two Single arms or one shared Dual arm can attach to the shelf and travel with it. For Dual and Landscape + portrait layouts, choose the mounting hardware under **Monitor settings → Monitor arms**. Each Single arm has an independently draggable clamp. The preview keeps each clamp footprint within a conservative 480 mm strip between the columns. Secretlab illustrates the approved area without labeling its exact boundaries. With a preview arm clamp installed on the riser, the modeled XL and XXL lids can meet that clamp during opening. The actual clearance needs a physical measurement. [Secretlab product specifications](https://secretlab.co/products/magnus-desk-riser) · [Assembly guide](https://assets.secretlab.co/assets/english_secretlab_magnus_desk_riser_assembly_20231023.pdf#page=1)

Black and Pure White are selectable independently from the desk finish. The US Pure White storefront identifies the variant as `M-RISER-WHITE`. The saved shelf location and mount surface carry over in schema version 3. [US Pure White product page](https://secretlab.co/products/magnus-desk-riser?sku=M-RISER-WHITE)

### Magnetic Ethernet Cable Extender

The extender mounts behind either leg. Its upper housing follows the desktop while the lower housing stays by the foot. The model uses the published 50.5 × 41 mm envelope and 525–1,146 mm mechanical range. The assembly drawing provides the proportions of the ports and the opening around the power plug. Rail cross-sections, magnetic contact pads, and installed vertical offsets are estimated. The US product page explicitly lists Pro and Pro XL. Compact and XXL are included as previews using their leg geometry. [Installation guide](https://assets.secretlab.co/assets/secretlab-magnetic-ethernet-cable-extender-user-manual.pdf#page=1) · [Product specifications](https://secretlab.co/products/ethernet-cable-extender)

The project is independent of Secretlab and the apartment planner reference.

### Premium PC Mount

The preview supports either lifting column and follows the desk as it rises. Secretlab publishes nominal mount dimensions of 219 × 98 × 414.5 mm, a compatible case width of 170–300 mm and height of 354–543 mm, and a 25 kg load capacity. The bracket, rail, support pad positions, and installed offsets are estimated from the assembly illustrations. The case depth field sizes a generic enclosure for the preview. See the manufacturer's [assembly guide](https://assets.secretlab.co/assets/magnus-pro-pack_secretlab-premium-pc-mount_assembly-guide.pdf#page=4) and [tested case list](https://assets.secretlab.co/assets/pc-mount-compatible-case-en.pdf#page=1).

The desk riser and standard Single and Dual monitor arms follow the desktop finish by default and accept manual finish overrides. Saved risers with an explicitly selected finish retain it.

### Magnetic headphone hanger

The magnetic hanger mounts under the front edge or a side channel on all four desk previews. Drag it along the selected edge to reposition it. The model uses Secretlab's 123.3 × 62 × 30 mm overall dimensions and 0.8 kg static load rating. The stepped profile, magnetic pad locations, and usable side-rail span are estimated from the [installation drawing](https://assets.secretlab.co/assets/secretlab-magnetic-headphone-hanger-user-manual-en.pdf) and [product photo](https://images.secretlab.co/theme/common/collections-v2-secretlab-magnetic-headphone-hanger.jpg).

### Lockable casters

The Heavy Duty set replaces the four leveling pads and raises the complete desk preview **59 mm**. The position of the feet, PC floor clearance, and height readout account for that rise. The brake pedals can be shown locked or unlocked. The wheel, stud, and latch dimensions are estimated from the [assembly and usage guide](https://assets.secretlab.co/assets/secretlab-magnus-lockable-casters-assembly-guide-and-user-manual-en.pdf#page=6). The 120 kg published rating includes the desktop.

The headphone hanger includes a default-on **Arctis Nova Pro Wireless** headset preview. Its dimensions and hanging pose are estimates based on [SteelSeries' product guide](https://downloads.steelseriescdn.com/guides/HS_arctis_nova_pro_wl_pig_web_1.pdf).

### MAGPAD desk mats

MAGPAD follows the published fixed-desktop dimensions for each size. The metal sleeves sit at the left and right edges and the mat leaves the tray cover free. Signature finishes show the Secretlab and MAGNUS corner marks with double stitching and modeled leatherette, NanoGen, or microsuede grain. On-Stage Standard, Dark Knight, Diablo, and Harry Potter use desk-surface textures aligned from official product photographs. The On-Stage grid is a visual reference. The Mat settings panel offers a close-up view and a link to the corresponding official swatch. Mat thickness and precise edge cuts remain estimates. See the [installation guide](https://assets.secretlab.co/assets/secretlab-magpad-assembly-guide-en.pdf#page=2) and [Compact and XXL launch FAQ](https://www.reddit.com/r/secretlab/comments/1xsp52l/faq_new_secretlab_magnus_pro_compact_and_xxl/).

### Laptop Mount Attachment

Choose **Laptop only** in Monitor layout, or select **Laptop Mount Attachment** as the mounted device for a compatible arm in Monitor settings. The attachment replaces the monitor at the arm’s quick release. It supports Single, Dual, and Vertical Monitor Stand arms. The preview uses Secretlab's published 290 × 210 mm tray, 17.3-inch laptop limit, and 0.5–6 kg load range. Vent, grip, and quick-release details and the generic laptop are estimates. The tray and laptop participate in the monitor-arm collision checks. [Product specifications](https://secretlab.co/products/laptop-mount-attachment) · [Installation guide](https://assets.secretlab.co/assets/secretlab-laptop-mount-attachment-user-manual.pdf#page=2)

### Monitor cable routing

Enable **Show monitor power cables** to trace one generic 5.5 mm power lead from each monitor through its arm to the tray. The route follows arm movement, supports shared clamps and the Vertical Stand, and wraps behind the riser and runs beneath the shelf to the tray on riser-mounted arms. Connector offsets, bends, and slack are estimated. [Arm setup guide](https://assets.secretlab.co/assets/secretlab-magnus-monitor-arm-setup-guide-en.pdf#page=4) · [Desk cable routing guide](https://assets.secretlab.co/assets/secretlab-magnus-pro-assembly-guide-and-user-manual-2mbp-v2-en.pdf#page=17)

Enable **Power Strip Surge Protector** to seat the monitor leads in separate AC outlets and show the strip’s supply cord plugged into the integrated socket at the top of the left leg. **Inspect tray** opens the cable cover. The US/Canada strip has six AC outlets, three USB-A ports, and one USB-C port. The 330 × 59 × 30 mm housing, connector placement, and cord slack are estimated. [Power strip specifications](https://blog.secretlab.co/stories/9-desk-accessories-to-get-organized-in-2024/) · [Desk assembly guide](https://assets.secretlab.co/assets/secretlab-magnus-pro-assembly-guide-and-user-manual-2mbp-v2-en.pdf#page=12)
