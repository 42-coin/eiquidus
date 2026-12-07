describe('explorer', function() {
  const lib = require('../lib/explorer');
  const data = require('./testData.js');
  const Decimal = require('decimal.js');

  describe('convert_to_satoshi', function() {
    it('should be able to convert round numbers', function() {
      const amount_sat = lib.convert_to_satoshi(new Decimal('500'));
      expect(amount_sat.toString()).toEqual('50000000000');
    });

    it('should be able to convert decimals above 1', function() {
      const amount_sat = lib.convert_to_satoshi(new Decimal('500.12564'));
      expect(amount_sat.toString()).toEqual('50012564000');
    });

    it('should be able to convert decimals below 1', function() {
      const amount_sat = lib.convert_to_satoshi(new Decimal('0.0005'));
      expect(amount_sat.toString()).toEqual('50000');
    });
  });

  describe('is_unique', function() {
    const arrayStrMap = [
      {'addresses' : 'XsF8k8s5CoS3XATqW2FkuTsznbJJzFAC2U'},
      {'addresses' : 'XsF8k8s5C14FbhqW2FkuATsznFACAfVhUn'},
      {'addresses' : 'XsF8k8s5CoAF5gTqW2FkuTsznbJJzhkj5A'},
      {'addresses' : 'XfuW2K9QiGMSsq5eXgtimEQvTvz9dzBCzb'}
    ];

    const arrayArrMap = [
      {'addresses' : ['XsF8k8s5CoS3XATqW2FkuTsznbJJzFAC2U']},
      {'addresses' : ['XsF8k8s5C14FbhqW2FkuATsznFACAfVhUn']},
      {'addresses' : ['XsF8k8s5CoAF5gTqW2FkuTsznbJJzhkj5A']},
      {'addresses' : ['XfuW2K9QiGMSsq5eXgtimEQvTvz9dzBCzb']}
    ];

    it('should return index of matching string object', function() {
      const index = lib.is_unique(arrayStrMap, arrayStrMap[2].addresses, 'addresses');
      expect(index).toEqual(2);
    });

    it('should return index of matching array object', function() {
      const index = lib.is_unique(arrayArrMap, arrayArrMap[2].addresses, 'addresses');
      expect(index).toEqual(2);
    });

    it('should return index of -1 if no matching string object', function() {
      const index = lib.is_unique(arrayStrMap, 'unique', 'addresses');
      expect(index).toEqual(-1);
    });

    it('should return index of -1 if no matching array object', function() {
      const index = lib.is_unique(arrayArrMap, ['unique'], 'addresses');
      expect(index).toEqual(-1);
    });
  });

  describe('prepare_vout', function() {
    let originalTimeout;

    beforeEach(function() {
      originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
      jasmine.DEFAULT_TIMEOUT_INTERVAL = 10000;
    });

    it('should ignore nonstandard outputs', function(done) {
      lib.prepare_vout(data.txA().vout, data.txA().txid, data.txA().vin, ((typeof data.txA().vjoinsplit === 'undefined' || data.txA().vjoinsplit == null) ? [] : data.txA().vjoinsplit), function(prepared) {
        expect(prepared.length).toEqual(2);
        done();
      });
    });

    it('should maintain order', function(done) {
      lib.prepare_vout(data.txA().vout, data.txA().txid, data.txA().vin, ((typeof data.txA().vjoinsplit === 'undefined' || data.txA().vjoinsplit == null) ? [] : data.txA().vjoinsplit), function(prepared) {
        expect(prepared[1].amount.toString()).toEqual('17499989908960');
        expect(prepared[1].addresses).toEqual('ENpRvyLpLFEyrMZthAGABhxZi3N4Byk3Ab');
        done();
      });
    });

    afterEach(function() {
      jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
    });
  });

  describe('calculate_total', function() {
    let originalTimeout;

    beforeEach(function() {
      originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
      jasmine.DEFAULT_TIMEOUT_INTERVAL = 10000;
    });

    it('should calculate correct total', function(done) {
      lib.prepare_vout(data.txA().vout, data.txA().txid, data.txA().vin, ((typeof data.txA().vjoinsplit === 'undefined' || data.txA().vjoinsplit == null) ? [] : data.txA().vjoinsplit), function(prepared) {
        const total = lib.calculate_total(prepared)
        expect(total.toString()).toEqual('19499989908960');
        done();
      });
    });

    afterEach(function() {
      jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
    });
  });

  describe('prepare_vin', function() {
    let originalTimeout;

    beforeEach(function() {
      originalTimeout = jasmine.DEFAULT_TIMEOUT_INTERVAL;
      jasmine.DEFAULT_TIMEOUT_INTERVAL = 10000;
    });

    it('should return array of correct length', function(done) {
      lib.prepare_vin(data.txB(), function(prepared) {
        expect(prepared.length).toEqual(1);
        done();
      });
    });

    it('should get correct input addresses', function(done) {
      lib.prepare_vin(data.txB(), function(prepared) {
        expect(prepared[0].amount.toString()).toEqual('27499989920000');
        expect(prepared[0].addresses).toEqual('coinbase');
        done();
      });
    });

    afterEach(function() {
      jasmine.DEFAULT_TIMEOUT_INTERVAL = originalTimeout;
    });
  });

  describe('is_falcon_script', function() {
    const falcon_script_hex = '10000102030405060708090a0b0c0d0e0f7520000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1fb9b3757575757551';

    it('should detect a strict falcon script', function() {
      expect(lib.is_falcon_script(falcon_script_hex)).toEqual(true);
    });

    it('should reject a non-falcon script', function() {
      expect(lib.is_falcon_script('76a914000102030405060708090a0b0c0d0e0f101112131415161788ac')).toEqual(false);
      expect(lib.is_falcon_script(null)).toEqual(false);
    });
  });

  describe('falcon_address_from_script', function() {
    it('should derive the correct mainnet falcon address from a strict falcon script', function() {
      const falcon_script_hex = '10000102030405060708090a0b0c0d0e0f7520000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1fb9b3757575757551';
      expect(lib.falcon_address_from_script(falcon_script_hex)).toEqual('fRfbpt3HTqKuxeqUUYXtG47VYhg15VQz4k');
    });
  });

  describe('falcon_address_from_p2sh', function() {
    it('should convert a P2SH address to the falcon address with the same payload', function() {
      expect(lib.falcon_address_from_p2sh('93m5uCYPXxJzgdrHZ5NoHw69gmtP8J8HoU')).toEqual('fE7KkLtznV4i29JnPYMhfLW9tcD8PwmALm');
    });

    it('should return non-decodable input unchanged', function() {
      expect(lib.falcon_address_from_p2sh('not-an-address')).toEqual('not-an-address');
    });
  });

  describe('address_aliases', function() {
    it('should map a P2SH address to itself plus the falcon alias', function() {
      expect(lib.address_aliases('9QEnUA3JnXaFXCAjm6fC2naraT6otg6jmV')).toEqual(['9QEnUA3JnXaFXCAjm6fC2naraT6otg6jmV', lib.falcon_address_from_p2sh('9QEnUA3JnXaFXCAjm6fC2naraT6otg6jmV')]);
    });

    it('should map a falcon address to itself plus the P2SH alias', function() {
      const falcon = lib.falcon_address_from_p2sh('9QEnUA3JnXaFXCAjm6fC2naraT6otg6jmV');
      const aliases = lib.address_aliases(falcon);
      expect(aliases[0]).toEqual(falcon);
      expect(aliases[1]).toEqual('9QEnUA3JnXaFXCAjm6fC2naraT6otg6jmV');
    });

    it('should leave other address versions untouched', function() {
      expect(lib.address_aliases('4Dhr5txw1nkUsSBFG3NyURpi8io4c6NKxZ')).toEqual(['4Dhr5txw1nkUsSBFG3NyURpi8io4c6NKxZ']);
      expect(lib.address_aliases('not-an-address')).toEqual(['not-an-address']);
    });
  });
});