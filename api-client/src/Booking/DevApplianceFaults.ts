/* The demo appliance services (the server has the same list in migration 20261219270000_appliance_faults.sql). Prices in rupees. */
/** [appliance type, code, name en, name hi, tier 1, tier 2, tier 3] */
export const DEV_APPLIANCE_FAULTS: [string, string, string, string, number, number, number][] = [
  ['grinder', 'ap_grinder_fix', 'Grinder repair', 'ग्राइंडर रिपेयर', 299, 249, 179],
  ['mixer', 'ap_mixer_fix', 'Mixer repair', 'मिक्सर रिपेयर', 299, 249, 179],
  ['washing_machine', 'ap_washing_machine_fix', 'Washing machine repair', 'वॉशिंग मशीन रिपेयर', 449, 349, 249],
  ['fridge', 'ap_fridge_fix', 'Fridge repair', 'फ़्रिज रिपेयर', 699, 549, 399],
  ['ac', 'ap_ac_fix', 'AC repair', 'एसी रिपेयर', 799, 649, 499],
  ['ac', 'ap_ac_service', 'AC service', 'एसी सर्विस', 599, 499, 399],
  ['ac', 'ap_ac_install', 'AC installation', 'एसी लगाना', 1499, 1199, 899],
  ['ac', 'ap_ac_uninstall', 'AC uninstallation', 'एसी उतारना', 799, 649, 499],
  ['microwave', 'ap_microwave_fix', 'Microwave repair', 'माइक्रोवेव रिपेयर', 549, 449, 329],
  ['geyser', 'ap_geyser_fix', 'Geyser repair', 'गीज़र रिपेयर', 499, 399, 299],
  ['tv', 'ap_tv_fix', 'TV repair', 'टीवी रिपेयर', 599, 499, 379],
  ['ro', 'ap_ro_fix', 'RO repair', 'RO रिपेयर', 399, 299, 229],
  ['stabiliser', 'ap_stabiliser_fix', 'Stabiliser repair', 'स्टेबलाइज़र रिपेयर', 399, 299, 229],
  ['water_pump', 'ap_water_pump_motor_fix', 'Water motor repair', 'वाटर मोटर रिपेयर', 449, 349, 249],
  ['water_pump', 'ap_water_pump_fix', 'Water pump repair', 'वाटर पंप रिपेयर', 449, 349, 249],
  ['gas_stove', 'ap_gas_stove_fix', 'Gas stove repair', 'गैस स्टोव रिपेयर', 299, 249, 179],
];
