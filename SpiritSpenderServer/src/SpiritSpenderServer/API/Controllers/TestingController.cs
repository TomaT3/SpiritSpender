namespace SpiritSpenderServer.API.Controllers;

using Microsoft.AspNetCore.Mvc;
using SpiritSpenderServer.HardwareControl.EmergencyStop;

[Route("api/[controller]")]
[ApiController]
public class TestingController : ControllerBase
{
    private IEmergencyStop _emergencyStop;

    public TestingController(IEmergencyStop emergencyStop)
    {
        _emergencyStop = emergencyStop;
    }

    [HttpPost("EmergencyStop")]
    public ActionResult EmergencyStop([FromBody] bool isEmergencyStopPressed)
    {
        _emergencyStop.SetEmergencyStop(isEmergencyStopPressed);
        return new OkResult();
    }

    [HttpPost("EmergencyStop/debounce-time")]
    public ActionResult EmergencyStopDebounceTime([FromBody] int debounceTime)
    {
        _emergencyStop.SetDebounceTime(debounceTime);
        return new OkResult();
    }
}
