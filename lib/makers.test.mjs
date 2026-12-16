import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildMakerIndex, editDistance, findTypingSlips, isTypingSlip, makerKey, makerName, pinCode, stateOf } from './makers.mjs';

// Every string below is a real spelling taken from the published records.

test('one maker written seven ways gets one key', () => {
  const spellings = [
    'M/s.Martin & brown bio-sciences pvt. Ltd, K.No.918/419, Malkumajra, Nalagarh Road, Baddi, Distt. Solan (H.P.)-173205',
    'M/s.Martin & Brown Bio-Sciences Pvt. Ltd., K.NO.918/419, Malkumajra, Nalagarh Road, Baddi, Distt. Solan (H.P.)-173205',
    'MARTIN & BROWN BIO-SCIENCES PVT. LTD., K.NO. 918/419, MALKUMAJRA, NALAGARH ROAD, BADDI, DIST.SOLAN (H.P.)-173205',
    'M/s.MARTIN& BROWN BIOSCIENCES PVT. LTD., K.No. 918/419, Malkumajra, Nalagarh Road, Baddi, Dist. Solan (H.P.)-173205',
    'M/s. Martin & Brown Bio- sciences Pvt. Ltd. K.no. 918/419 Malkumajra Nalagarh Road Baddi, Dist. Solan (H.P.)-173205',
    'M/s. Martin & Brown Bio- Sciences Pvt.Ltd., K.No- 918/419, Malkumajra, Nalagarh Road, Baddi, Dist- Solan, HP-173205',
    'Martin & Brown Bio-Sciences Pvt. Ltd.,K.No. 918/419, Malkumajra, Nalagarh Road, Baddi, Dist.Solan (H.P.)-173205',
  ];
  const keys = new Set(spellings.map(makerKey));
  assert.deepEqual([...keys], ['martin and brown bioscience']);
});

test('the name ends where the address starts, even with no comma', () => {
  assert.equal(makerKey('Gidsha Pharmaceuticals Plot No. 611 612, Mega GIDC, Kharedi, Dahod 389151, Gujarat'), 'gidsha pharma');
  assert.equal(makerKey('M/s. Gidsha Pharmaceuticals, Plot No.-611 612, Mega GIDC, Kharedi, Dahod-389151, Gujarat'), 'gidsha pharma');
  assert.equal(makerKey('Zee Laboratories Ltd. Behind 47, Industrial Area, Paonta Sahib-173025'), 'zee lab');
  assert.equal(makerKey('Zee Laboratories 47, Industrial Area, Paonta Sahib-173025'), 'zee lab');
  assert.equal(makerKey('M/s. Zee Laboratories Ltd., Paonta Sahib'), 'zee lab');
  assert.equal(makerKey('SAI Parenterals Ltd. D1&D4, Survey No.280,Phase-V, IDA,Jeedimetla, Hyderabad-500055, Telangana, India'), 'sai parenterals');
  assert.equal(makerKey('M/s. Sai Parenterals Pvt. Ltd., Hyderabad - 500055'), 'sai parenterals');
});

test('"a unit of" and unit numbers are not part of the name', () => {
  const a = makerKey('Alkem Health Science, A unit of Alkem Laboratories Limited, Unit-2, Samardung, Karek Block, P.O.: Namthang, Distt. Namchi, Sikkim - 737137.');
  const b = makerKey('M/s. Alkem Health Sciences Unit-2, Samardung, Karak Block, P.O. Namthang, South Sikkim-737137.');
  const c = makerKey('M/s. Alkem Health Science A Unit of Alkem Laboratories Limited, Unit-2, Samardung, Karek Block, PO. Nanthang, South Sikkim - 737137');
  assert.equal(a, 'alkem health science');
  assert.equal(b, a);
  assert.equal(c, a);
});

test('a unit number in brackets is not part of the name', () => {
  const raw = 'Bio Medica Laboratories Ltd. (Unit 2),11-B & 11C Sector-E, Sanwer Road, Industrial Area, Indore-452015';
  assert.equal(makerKey(raw), 'bio medica lab');
  assert.equal(makerName(raw), 'Bio Medica Laboratories Ltd');
});

test('company words like India, Ltd and Pvt do not split a maker', () => {
  assert.equal(makerKey('Unicure India Ltd, Plot No. 46(B)/49B, Raipur, Bhagwanpur, Roorkee, Dist. Haridwar, Uttarakhand'), 'unicure');
  assert.equal(makerKey('M/s. Unicure India Ltd., C-21, 22 & 23, Sector-3, Noida ? 201301, Distt. Gautam Budh Nagar, Uttar Pradesh'), 'unicure');
  assert.equal(makerKey('Unicure India Ltd,, C-21, 22 & 23, Sector-3, Noida- 201 301, Distt. Gautam Budh Nagar (U.P.).'), 'unicure');
});

test('a name that starts with MS keeps its letters', () => {
  assert.equal(makerKey('MSN Laboratories Pvt. Ltd., Sy. No. 317, Rudraram, Sangareddy, Telangana'), 'msn lab');
  assert.equal(makerKey('Ms. MSN Laboratories Pvt Ltd, Hyderabad'), 'msn lab');
});

test('different makers stay different', () => {
  assert.notEqual(makerKey('Zee Laboratories Ltd., Paonta Sahib'), makerKey('Zee Drugs, Paonta Sahib'));
  assert.notEqual(makerKey('Sai Parenterals Ltd., Hyderabad'), makerKey('Sai Tech Medicare Pvt. Ltd., Solan'));
});

test('a missing space after a full stop does not glue the address to the name', () => {
  assert.equal(makerKey('Zee Laboratories Ltd.Behind 47, Industrial Area, Paonta Sahib-173025'), 'zee lab');
});

test('editDistance counts single-letter edits', () => {
  assert.equal(editDistance('sai parenterals', 'sai parentrals'), 1);
  assert.equal(editDistance('unicure', 'unicures'), 1);
  assert.equal(editDistance('zee lab', 'zee drugs'), 5);
});

test('typing slips at the same PIN code are joined to the main spelling', () => {
  const records = [
    { id: 'a', month: '2025-01', makerRaw: 'M/s. SAI Parenterals Limited, D1 &D4, Survey No. 280, Jeedimetla, Hyderabad-500055, TS' },
    { id: 'b', month: '2025-02', makerRaw: 'SAI Parenterals Ltd. D1&D4, Survey No.280, Jeedimetla, Hyderabad-500055, Telangana' },
    { id: 'c', month: '2024-05', makerRaw: 'Sai parentrals limited, D4, Phase V, IDA, Jeedimetla, Hyderabad-500055' },
    { id: 'd', month: '2024-06', makerRaw: 'Sai Pharma Works, Jeedimetla, Hyderabad-500055' },
  ];
  assert.deepEqual([...findTypingSlips(records)], [['sai parentrals', 'sai parenterals']]);

  const index = buildMakerIndex(records);
  assert.equal(index.get('sai parenterals').batches, 3);
  assert.equal(index.has('sai parentrals'), false);
  assert.equal(index.get('sai pharma works').batches, 1); // a different maker at the same PIN stays separate
});

test('isTypingSlip joins real slips', () => {
  // Pairs seen at the same PIN code in the published records.
  assert.equal(isTypingSlip('wings biotech', 'wingsbiotech'), true);
  assert.equal(isTypingSlip('l v lifescience', 'lv lifescience'), true);
  assert.equal(isTypingSlip('morepen lab', 'morepan lab'), true);
  assert.equal(isTypingSlip('jackson lab', 'jakson lab'), true);
  assert.equal(isTypingSlip('hindustan antibiotics', 'hidustan antibitics'), true);
  assert.equal(isTypingSlip('mascot health series', 'mascot health services'), true);
});

test('isTypingSlip keeps different companies apart', () => {
  // Also pairs seen at the same PIN code: these are different names.
  assert.equal(isTypingSlip('yl pharma', 'dm pharma'), false);
  assert.equal(isTypingSlip('sb lifescience', 'csd lifescience'), false);
  assert.equal(isTypingSlip('ciel pharma', 'noel pharma'), false);
  assert.equal(isTypingSlip('jineka healthcare', 'zaneka healthcare'), false);
  assert.equal(isTypingSlip('alpa lab', 'alpha lab'), false);
});

test('the same slip at a different PIN code is left alone', () => {
  const records = [
    { id: 'a', month: '2025-01', makerRaw: 'Unicure India Ltd, C-21, Sector-3, Noida-201301 (UP)' },
    { id: 'b', month: '2025-02', makerRaw: 'Unicures India, Plot 4, Baddi, Solan-173205 (H.P.)' },
  ];
  assert.equal(findTypingSlips(records).size, 0);
});

test('missing makers are grouped as unknown, not as a company', () => {
  for (const blank of ['Not applicable', 'Not Mentioned', 'NA', '', '  -  ', 'NIL,NIL NIL', 'NM']) {
    assert.equal(makerKey(blank), 'unknown');
  }
});

test('a record that starts with the address has no maker name', () => {
  assert.equal(makerKey('38, Pharma City, Selaqui Dehradun-248011'), 'unknown');
  assert.equal(makerKey('Plot No.11, Pharmacity-Selaqui, Dehradun, Uttarakhand, 248011'), 'unknown');
  assert.equal(makerKey('Ltd.,PlotNo.212-216, Sector-1, Pithampue (Distt.Dhar) M.P'), 'unknown');
});

test('the maker is found when batch details come first', () => {
  const raw = 'B. No.: 8S17004, Mfg dt: 05/2018, Exp dt: 04/2020, Mfd by: M/s. Albert David Ltd., 5/11, D.Gupta Lane, Kolkatta-700050, INDIA.';
  assert.equal(makerKey(raw), 'albert david');
  assert.equal(makerName(raw), 'Albert David Ltd');
});

test('Ind. means Industries', () => {
  assert.equal(
    makerKey('M/s. Sun Pharmaceutical Ind. Ltd., V.P.O. Bathu, Dist Una, Himachal Pradesh - 174301'),
    makerKey('Sun Pharmaceutical Industries Limited, Halol, Gujarat'),
  );
});

test('makerName gives a clean name to show on screen', () => {
  assert.equal(makerName('M/s.Martin & brown bio-sciences pvt. Ltd, K.No.918/419, Malkumajra'), 'Martin & brown bio-sciences pvt. Ltd');
  assert.equal(makerName('Gidsha Pharmaceuticals Plot No. 611 612, Mega GIDC'), 'Gidsha Pharmaceuticals');
});

test('pinCode takes the PIN, not the plot number', () => {
  assert.equal(pinCode('Gidsha Pharmaceuticals Plot No. 611 612, Mega GIDC, Kharedi, Dahod 389151, Gujarat'), '389151');
  assert.equal(pinCode('Unicure India Ltd,, C-21, 22 & 23, Sector-3, Noida- 201 301, Distt. Gautam Budh Nagar (U.P.).'), '201301');
  assert.equal(pinCode('M/s. Zee Laboratories Ltd., Paonta Sahib'), '');
});

test('stateOf reads the state from full names and short forms', () => {
  assert.equal(stateOf('K.No. 918/419, Malkumajra, Nalagarh Road, Baddi, Dist. Solan (H.P.)-173205'), 'Himachal Pradesh');
  assert.equal(stateOf('D1 &D4, Survey No. 280, Phase-V, IDA, Jeedimetla, Hyderabad-500055, TS'), 'Telangana');
  assert.equal(stateOf('Sector-3, Noida-201301, Distt. Gautam Budh Nagar (UP)'), 'Uttar Pradesh');
  assert.equal(stateOf('Mega GIDC, Kharedi, Dahod 389151, Gujarat'), 'Gujarat');
  assert.equal(stateOf('somewhere with no state'), '');
});

test('buildMakerIndex counts batches and months per maker and keeps the spellings', () => {
  const records = [
    { id: 'a', month: '2026-01', makerRaw: 'M/s. Zee Laboratories Ltd., Behind 47, Industrial Area, Paonta Sahib-173025' },
    { id: 'b', month: '2026-01', makerRaw: 'Zee Laboratories 47, Industrial Area, Paonta Sahib-173025' },
    { id: 'c', month: '2026-03', makerRaw: 'Zee Laboratories Ltd. Behind 47, Industrial Area, Paonta Sahib-173025' },
    { id: 'd', month: '2026-03', makerRaw: 'Not Mentioned' },
  ];
  const index = buildMakerIndex(records);
  const zee = index.get('zee lab');
  assert.equal(zee.batches, 3);
  assert.deepEqual(zee.months, ['2026-01', '2026-03']);
  assert.equal(zee.spellings, 3);
  assert.deepEqual(zee.recordIds, ['a', 'b', 'c']);
  assert.equal(zee.name, 'Zee Laboratories Ltd');
  assert.equal(index.get('unknown').batches, 1);
});
