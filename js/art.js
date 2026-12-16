/* LIQUIDATION — art registry.
 * Every card points at a 64x48 pixel-art PNG in art/ (4:3, scaled up nearest-neighbor).
 * To swap in new art, replace art/<ID>.png with your own image (any 4:3 size), or point an ID at a new file:
 *   window.LIQ_ART['SY-04'] = 'art/my-debt-collector.png';
 * Remove an entry to fall back to the generated placeholder sprite.
 */
window.LIQ_ART = window.LIQ_ART || {};
['CO-01','CO-02','CO-03','CO-04','CO-05','CO-06','CO-07','CO-08','CO-09','CO-10','CO-11','CO-12','CO-13','CO-14','CO-15','CO-16','CO-17','CO-18','CO-19','CO-20','GU-01','GU-02','GU-03','GU-04','GU-05','GU-06','GU-07','GU-08','GU-09','GU-10','GU-11','GU-12','GU-13','GU-14','GU-15','GU-16','GU-17','GU-18','GU-19','GU-20','MR-01','MR-02','MR-03','MR-04','MR-05','MR-06','MR-07','MR-08','MR-09','MR-10','MR-11','MR-12','MR-13','MR-14','MR-15','MR-16','MR-17','MR-18','MR-19','MR-20','MR-21','MR-22','MR-23','MR-24','MR-25','MR-26','MR-27','MR-28','MR-29','MR-30','NE-01','NE-02','NE-03','NE-04','NE-05','NE-06','NE-07','NE-08','NE-09','NE-10','NE-11','NE-12','NE-13','NE-14','NE-15','NE-16','NE-17','NE-18','NE-19','NE-20','SY-01','SY-02','SY-03','SY-04','SY-05','SY-06','SY-07','SY-08','SY-09','SY-10','SY-11','SY-12','SY-13','SY-14','SY-15','SY-16','SY-17','SY-18','SY-19','SY-20','VO-01','VO-02','VO-03','VO-04','VO-05','VO-06','VO-07','VO-08','VO-09','VO-10','VO-11','VO-12','VO-13','VO-14','VO-15','VO-16','VO-17','VO-18','VO-19','VO-20'].forEach(id => { if (!window.LIQ_ART[id]) window.LIQ_ART[id] = 'art/' + id + '.png'; });
