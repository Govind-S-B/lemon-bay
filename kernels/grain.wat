;; Generate 16 rows of a periodic 512x512 RGBA8 texture at a time.
;; One fixed page. Copy bytes 0..32767 to their final position in JS.
;; Bytes 32768..33279 hold a 64-element smoothstep table.
(module
  (memory (export "m") 1 1)

  ;; The high 32 bits of x*374761393 + y*668265263 are discarded.
  ;; Scale to the byte range here; 255/2^32 is an exact binary fraction.
  (func $hash (param $x i32) (param $y i32) (result f64)
    (local $h i32)
    (local.set $h (i32.add (i32.mul (local.get $x) (i32.const 374761393))
                           (i32.mul (local.get $y) (i32.const 668265263))))
    (local.set $h (i32.mul (i32.xor (local.get $h) (i32.shr_u (local.get $h) (i32.const 13)))
                          (i32.const 1274126177)))
    (f64.mul (f64.convert_i32_u (i32.xor (local.get $h) (i32.shr_u (local.get $h) (i32.const 16))))
             (f64.const 0x1.fep-25)))

  (func $fill (export "f") (param $row i32)
    (local $k i32) (local $offset i32) (local $mask i32) (local $x i32)
    (local $j i32) (local $d i32) (local $idx i32) (local $seed i32)
    (local $a f64) (local $b f64) (local $slope f64) (local $v f64)
    ;; Period 1 has no interpolation.
    (loop $pixel
      (i32.store8 (local.get $offset)
        (i32.trunc_sat_f64_s
          (call $hash (i32.and (i32.shr_u (local.get $offset) (i32.const 2)) (i32.const 511))
                      (i32.add (local.get $row) (i32.shr_u (local.get $offset) (i32.const 11))))))
      (br_if $pixel (i32.lt_u
        (local.tee $offset (i32.add (local.get $offset) (i32.const 4))) (i32.const 32768))))

    ;; One exact 64-value table covers all three coarser grids.
    ;; d = byte stride and number of cells. idx = 8*x for x in 0..63.
    ;; smooth(0,512,idx) = idx^2 * (768-idx) / 2^26.
    (loop $table
      (f64.store offset=32768 (local.get $idx)
        (f64.mul (f64.convert_i32_u
          (i32.mul (i32.mul (local.get $idx) (local.get $idx))
                   (i32.sub (i32.const 768) (local.get $idx)))) (f64.const 0x1p-26)))
      (br_if $table (i32.lt_u (local.tee $idx (i32.add (local.get $idx) (i32.const 8))) (i32.const 512))))
    (loop $band
      (local.set $offset (local.tee $k (i32.add (local.get $k) (i32.const 1))))
      (local.set $mask (i32.sub (local.tee $d (i32.shr_u (i32.const 512)
        (i32.mul (local.get $k) (i32.const 2)))) (i32.const 1)))
      (loop $line
        ;; j = floor(y / period), the low nine bits index the curve.
        (local.set $j (i32.shr_u (local.tee $idx
          (i32.mul (i32.add (local.get $row) (i32.shr_u (local.get $offset) (i32.const 11))) (local.get $d))) (i32.const 9)))
        (local.set $v (f64.load offset=32768 (i32.and (local.get $idx) (i32.const 511))))
        (local.set $x (i32.const 0))
        (loop $edge
          ;; Interpolate each vertical edge once; its neighbour reuses it.
          (local.set $a (local.get $b))
          (local.set $b (call $hash
            (local.tee $seed (i32.add (i32.mul (i32.const 533) (local.get $k)) (i32.and (local.get $x) (local.get $mask))))
            (local.get $j)))
          (local.set $b (f64.add (local.get $b)
            (f64.mul (local.get $v) (f64.sub (call $hash
              (local.get $seed)
              (i32.and (i32.add (local.get $j) (i32.const 1)) (local.get $mask)))
              (local.get $b)))))
          (if (local.get $x) (then
            (local.set $slope (f64.sub (local.get $b) (local.get $a)))
            (local.set $idx (i32.const 0))
            ;; Byte stores preserve the other interleaved channels.
            (loop $column
              (i32.store8 offset=0 (local.get $offset)
                (i32.trunc_sat_f64_s (f64.add (local.get $a)
                  (f64.mul (local.get $slope) (f64.load offset=32768 (local.get $idx))))))
              (local.set $idx (i32.add (local.get $idx) (local.get $d)))
              (local.set $offset (i32.add (local.get $offset) (i32.const 4)))
              (br_if $column (i32.lt_u (local.get $idx) (i32.const 512))))))
          (br_if $edge (i32.le_u (local.tee $x (i32.add (local.get $x) (i32.const 1)))
                                 (local.get $d))))
        (br_if $line (i32.lt_u (local.get $offset) (i32.const 32768))))
      (br_if $band (i32.lt_u (local.get $k) (i32.const 3)))))
)
