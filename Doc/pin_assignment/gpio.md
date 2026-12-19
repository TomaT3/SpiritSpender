**GPIO Pin Assignment Raspberry Pi**

The axes are controlled by the ESP32, see below.

<br>

|GPIO<br>Outputs|Description|
|:--:|----------------------|
|18|Spender Motor up|
|23|Spender Motor down|
|13|Green Lamp|
|19|Red Lamp|
|24|Pump on turn right|
|25|Pump on turn left|

<br>

|GPIO<br>Inputs|Description|
|:--:|---------------------|
|12|Emergency-Stop|
|26|Tray retracted|

<br>

**GPIO Pin Assignment ESP32**

Taken from `NC (ESP32)/FluidNc/config.yaml`.

|GPIO|Direction|Description|
|:--:|:--:|----------------------|
|27|Output|X-Axis pulse|
|26|Output|X-Axis direction|
|17|Output|Y-Axis pulse|
|16|Output|Y-Axis direction|
|33|Output|Disable both stepper controllers|
|32|Input|Reference switch X-Axis|
|18|Input|Reference switch Y-Axis|
