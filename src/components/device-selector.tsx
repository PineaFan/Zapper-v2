"use client";

import type { Config, User } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import {
  Table2Icon,
  ZapIcon,
  WavesIcon,
  ZapOffIcon,
  CircleSlashIcon,
  ListIndentIncreaseIcon,
  ListXIcon,
} from "lucide-react";
import { Label } from "./ui/label";
import { Badge } from "./ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";
import { Switch } from "./ui/switch";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { ChangeIcon } from "./change-icon";

const icons = {
  enabled: {
    frequency: ZapIcon,
    flat: WavesIcon,
  },
  disabled: {
    frequency: ZapOffIcon,
    flat: CircleSlashIcon,
  },
};

export function DeviceCard({
  config,
  selectedDevices,
  setSelectedDevices,
}: {
  config: Config;
  selectedDevices: Set<string>;
  setSelectedDevices: (devices: Set<string>) => void;
}) {
  // Used to indicate the default state of the device, without any overrides
  const [toggleStates, setToggleStates] = useState<Record<string, boolean>>({});
  const [disabledUsers, setDisabledUsers] = useState<Set<string>>(new Set());
  const [isolateChannel, setIsolatedChannel] = useState<string | null>(null);
  const [isolatedUser, setIsolatedUser] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    // Update all toggles to match selectedDevices
    const newToggleStates: Record<string, boolean> = {};
    Object.values(config.connections).forEach((user) => {
      user.devices.forEach((device) => {
        newToggleStates[device.id] = selectedDevices.has(device.id);
      });
    });
    setToggleStates(newToggleStates);
  }, [selectedDevices, config.connections, mounted]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const users = Object.values(config.connections);

  const toggleUser = (userId: string) => {
    const newDisabledUsers = new Set(disabledUsers);
    if (newDisabledUsers.has(userId)) {
      newDisabledUsers.delete(userId);
    } else {
      newDisabledUsers.add(userId);
    }
    setDisabledUsers(newDisabledUsers);

    if (newDisabledUsers.has(userId)) {
      // Deselect all devices for the user, without modifying toggleStates
      const newSelectedDevices = new Set(selectedDevices);
      users
        .find((u) => u.id === userId)
        ?.devices.forEach((device) => {
          newSelectedDevices.delete(device.id);
        });
      setSelectedDevices(newSelectedDevices);
    } else {
      // Set the devices for the user back to their toggleStates
      const newSelectedDevices = new Set(selectedDevices);
      users
        .find((u) => u.id === userId)
        ?.devices.forEach((device) => {
          const deviceKey = device.id;
          if (deviceKey in toggleStates) {
            if (toggleStates[deviceKey]) {
              newSelectedDevices.add(deviceKey);
            } else {
              newSelectedDevices.delete(deviceKey);
            }
          }
        });
      setSelectedDevices(newSelectedDevices);
    }
  };

  const toggleDevice = (deviceKey: string) => {
    const newSelectedDevices = new Set(selectedDevices);
    if (newSelectedDevices.has(deviceKey)) {
      newSelectedDevices.delete(deviceKey);
      setToggleStates({
        ...toggleStates,
        [deviceKey]: false,
      });
    } else {
      newSelectedDevices.add(deviceKey);
      setToggleStates({
        ...toggleStates,
        [deviceKey]: true,
      });
    }
    setSelectedDevices(newSelectedDevices);
  };

  const getEnabledDeviceCount = (user: User) => {
    return user.devices.filter((device) => selectedDevices.has(device.id))
      .length;
  };

  const isDeviceEffectivelyEnabled = (deviceKey: string, userId: string) => {
    if (isolateChannel) {
      // Only enable the device whose key matches the isolated channel's key
      return deviceKey === isolateChannel;
    }
    if (isolatedUser && isolatedUser !== userId) {
      return false;
    }
    if (disabledUsers.has(userId) && !(isolatedUser === userId)) {
      return false;
    }
    if (deviceKey in toggleStates) {
      return toggleStates[deviceKey];
    }
    return selectedDevices.has(deviceKey);
  };

  const userOwnsIsolatedDevice = (user: User) => {
    if (!isolateChannel) return false;
    return user.devices.some((device) => device.id === isolateChannel);
  };

  return (
    <Card className="w-full h-full">
      <CardHeader>
        <CardTitle>
          <Table2Icon className="inline" size={20} />
          Devices
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {users.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            No users configured. Add a user to get started.
          </div>
        ) : (
          users.map((user) => (
            <div key={user.id} className="space-y-3">
              <div className="flex items-center gap-3 pb-2 border-b border-border group">
                <Switch
                  id={`user-${user.id}`}
                  checked={
                    !disabledUsers.has(user.id) ||
                    userOwnsIsolatedDevice(user) ||
                    isolatedUser === user.id
                  }
                  onCheckedChange={() => {
                    if (userOwnsIsolatedDevice(user)) {
                      setIsolatedChannel(null);
                      if (!disabledUsers.has(user.id)) toggleUser(user.id);
                      return;
                    }
                    if (isolatedUser === user.id) {
                      setIsolatedUser(null);
                      if (!disabledUsers.has(user.id)) toggleUser(user.id);
                      return;
                    }
                    toggleUser(user.id);
                  }}
                  className="cursor-pointer"
                  disabled={
                    (isolateChannel !== null &&
                      !userOwnsIsolatedDevice(user)) ||
                    (isolatedUser !== null && isolatedUser !== user.id)
                  }
                  aria-label="Toggle User"
                />
                <Label
                  htmlFor={`user-${user.id}`}
                  className="font-semibold text-base cursor-pointer overflow-hidden text-ellipsis w-full inline-block"
                >
                  {user.name}
                </Label>
                <Button
                  variant={isolatedUser === user.id ? "default" : "ghost"}
                  size="sm"
                  className="h-6 w-8"
                  onClick={() => {
                    setIsolatedChannel(null);

                    if (isolatedUser === user.id) {
                      const restoredDevices = new Set<string>();
                      users.forEach((u) => {
                        if (!disabledUsers.has(u.id)) {
                          u.devices.forEach((d) => {
                            if (toggleStates[d.id]) {
                              restoredDevices.add(d.id);
                            }
                          });
                        }
                      });
                      setIsolatedUser(null);
                      setSelectedDevices(restoredDevices);
                    } else {
                      setIsolatedUser(user.id);
                      const maskedDevices = new Set<string>();
                      user.devices.forEach((d) => {
                        if (toggleStates[d.id]) {
                          maskedDevices.add(d.id);
                        }
                      });
                      setSelectedDevices(maskedDevices);
                    }
                  }}
                  aria-label={
                    isolatedUser === user.id
                      ? "Un-isolate User"
                      : "Isolate User"
                  }
                >
                  <ChangeIcon
                    changeKey={`isolate-user-${isolatedUser}-${user.id}`}
                  >
                    {isolatedUser === user.id ? (
                      <ListXIcon size={12} />
                    ) : (
                      <ListIndentIncreaseIcon size={12} />
                    )}
                  </ChangeIcon>
                </Button>
                <Badge variant="outline" className="text-xs">
                  {getEnabledDeviceCount(user)} / {user.devices.length} enabled
                </Badge>
              </div>

              <div className="w-full">
                <div className="grid gap-x-2 w-full items-center auto-rows-fr grid-cols-[min-content_min-content_minmax(min-content,_max-content)_1fr_minmax(min-content,_max-content)]">
                  {user.devices.map((device) => {
                    const isSelected = toggleStates[device.id];
                    const isEffectivelyEnabled = isDeviceEffectivelyEnabled(
                      device.id,
                      user.id
                    );

                    return (
                      <div key={device.id} className="contents">
                        <Switch
                          id={device.id}
                          className="cursor-pointer"
                          checked={isSelected || isolateChannel === device.id}
                          disabled={
                            (isolatedUser !== user.id &&
                              disabledUsers.has(user.id) &&
                              !userOwnsIsolatedDevice(user)) ||
                            (isolateChannel !== null &&
                              isolateChannel !== device.id) ||
                            (isolatedUser !== null && isolatedUser !== user.id)
                          }
                          onCheckedChange={() => {
                            if (isolateChannel === device.id) {
                              setIsolatedChannel(null);
                              if (isSelected) toggleDevice(device.id);
                              return;
                            }
                            toggleDevice(device.id);
                          }}
                        />
                        <Button
                          variant={
                            isolateChannel === device.id ? "default" : "ghost"
                          }
                          size="sm"
                          className="h-6 w-8"
                          onClick={() => {
                            setIsolatedUser(null);
                            if (isolateChannel === device.id) {
                              setIsolatedChannel(null);
                              const restoredDevices = new Set<string>();
                              users.forEach((u) => {
                                if (!disabledUsers.has(u.id)) {
                                  u.devices.forEach((d) => {
                                    if (toggleStates[d.id]) {
                                      restoredDevices.add(d.id);
                                    }
                                  });
                                }
                              });
                              setSelectedDevices(restoredDevices);
                            } else {
                              setIsolatedChannel(device.id);
                              setSelectedDevices(new Set([device.id]));
                            }
                          }}
                        >
                          <ChangeIcon
                            changeKey={`isolate-${isolateChannel}-${device.id}`}
                          >
                            {isolateChannel === device.id ? (
                              <ListXIcon size={12} />
                            ) : (
                              <ListIndentIncreaseIcon size={12} />
                            )}
                          </ChangeIcon>
                        </Button>
                        <Label
                          htmlFor={device.id}
                          className="cursor-pointer text-sm duration-200 min-w-max text-pretty"
                          style={{ minWidth: 0 }}
                        >
                          {device.location || device.name || "Unnamed Device"}
                        </Label>
                        <div />
                        <div className="justify-end flex">
                          <Tooltip>
                            <TooltipContent side="right" align="center">
                              {device.location && (
                                <p>Device Location: {device.location}</p>
                              )}
                              {device.name && <p>Device Name: {device.name}</p>}
                              <p>Device ID: {device.webhook}</p>
                            </TooltipContent>
                            <TooltipTrigger>
                              <div className="justify-end flex gap-2 items-center overflow-y-hidden">
                                <span
                                  className="text-xs width-full text-muted-foreground font-mono overflow-ellipsis line-clamp-2 text-end"
                                  style={{ overflow: "unset" }}
                                >
                                  {device.name}
                                </span>
                                <ChangeIcon
                                  changeKey={`${isEffectivelyEnabled}-${device.supportsFrequency}`}
                                  withScale={!device.supportsFrequency}
                                >
                                  {(() => {
                                    const IconComponent =
                                      icons[
                                        isEffectivelyEnabled
                                          ? "enabled"
                                          : "disabled"
                                      ][
                                        device.supportsFrequency
                                          ? "frequency"
                                          : "flat"
                                      ];
                                    return (
                                      <IconComponent
                                        size={16}
                                        className={
                                          isEffectivelyEnabled
                                            ? "text-green-600 dark:text-green-500"
                                            : isSelected
                                            ? "text-orange-600 dark:text-orange-500"
                                            : "text-red-600 dark:text-red-500"
                                        }
                                      />
                                    );
                                  })()}
                                </ChangeIcon>
                              </div>
                            </TooltipTrigger>
                          </Tooltip>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
