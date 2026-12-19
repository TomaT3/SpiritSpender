namespace SpiritSpenderServer.Tests;

using MotionCalc;

public class MotionCalculatorHelperTests
{
    [Theory]
    [InlineData(200, 5.25)] // 1.25 s accelerating, 2.75 s at full speed, 1.25 s braking
    [InlineData(40, 2)] // full speed is not reached
    public void Calculates_the_travel_time(double distance, double expected)
        => Assert.Equal(expected, MotionCalculatorHelper.GetTimeForDistance(distance, acceleration: 40, travelSpeed: 50), precision: 6);
}
