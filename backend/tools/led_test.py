"""
LED matrix hardware test: four MAX7219 8x8 modules, daisy-chained, on SPI.

Lights each module on its own for 2 seconds (so you can see which physical
module is which), then all four together, then clears the display.

Wiring (Raspberry Pi 5, SPI enabled):
    VCC -> pin 2 (5V)    GND -> pin 6    DIN -> pin 19 (MOSI)
    CS  -> pin 24 (CE0)  CLK -> pin 23 (SCLK)
Chain: Pi -> bottom-left -> top-left -> top-right -> bottom-right

Run on the Pi, from the backend folder:
    python tools/led_test.py
Press Ctrl+C at any time to stop; the display is cleared on the way out.
"""
import time

from luma.core.interface.serial import spi, noop
from luma.core.render import canvas
from luma.led_matrix.device import max7219

MODULES = 4        # number of MAX7219 modules in the chain
BRIGHTNESS = 16    # 0-255; kept low because the modules run off the Pi's 5V pin
HOLD = 2           # seconds to keep each pattern lit

# SPI port 0, device 0 = /dev/spidev0.0 (CS on CE0, pin 24).
# gpio=noop(): the MAX7219 doesn't need any extra GPIO pins, and this stops luma
# trying to load RPi.GPIO, which doesn't work on the Pi 5.
serial = spi(port=0, device=0, gpio=noop(), bus_speed_hz=500000)

# Treat the 4 chained modules as one display, 32 pixels wide x 8 high.
# Module 1 = columns 0-7 = the chip nearest the Pi, module 2 = columns 8-15, and so on.
# contrast= sets the brightness as the display is switched on, so it never starts bright.
device = max7219(serial, cascaded=MODULES, contrast=BRIGHTNESS)

try:
    # One module at a time, so you can match each number to a physical module
    for n in range(MODULES):
        print(f"Lighting module {n + 1}")
        left = n * 8                                   # first column of this module
        with canvas(device) as draw:                   # draw a frame; it's sent to the LEDs when the block ends
            draw.rectangle((left, 0, left + 7, 7), fill="white")   # fill this module's 8x8 square
        time.sleep(HOLD)

    # All four modules at once
    print("Lighting all modules")
    with canvas(device) as draw:
        draw.rectangle((0, 0, device.width - 1, device.height - 1), fill="white")
    time.sleep(HOLD)
    print("Done")

except KeyboardInterrupt:
    print("\nStopped")    # Ctrl+C: stop quietly instead of printing an error

finally:
    device.clear()        # always turn every LED off, even after Ctrl+C or an error
