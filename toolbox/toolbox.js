const toolbox = {
  "kind": "categoryToolbox",
  "contents": [
    {
      "kind": "category",
      "name": "Logic",
      "categorystyle": "logic_category",
      "contents": [
        { "kind": "block", "type": "controls_if" },
        { "kind": "block", "type": "logic_compare" },
        { "kind": "block", "type": "logic_operation" },
            {
              "kind": "block",
              "type": "logic_negate",
              "inputs": {
                "BOOL": {
                  "shadow": {
                    "type": "logic_boolean",
                    "fields": { "BOOL": "TRUE" }
                  }
                }
              }
            },
        { "kind": "block", "type": "logic_boolean" },
        { "kind": "block", "type": "logic_null" },
        { "kind": "block", "type": "logic_ternary" },
        { "kind": "block", "type": "logic_is_between" }
      ]
    },
    {
      "kind": "category",
      "name": "Loops",
      "categorystyle": "loop_category",
      "contents": [
        { "kind": "block", "type": "controls_repeat_ext" },
        { "kind": "block", "type": "controls_whileUntil" },
        { "kind": "block", "type": "controls_for" },
        { "kind": "block", "type": "controls_forEach" },
        { "kind": "block", "type": "controls_flow_statements" }
      ]
    },
    {
      "kind": "category",
      "name": "Math",
      "categorystyle": "math_category",
      "contents": [
        { "kind": "block", "type": "math_number" },
        { "kind": "block", "type": "math_arithmetic" },
        { "kind": "block", "type": "math_single" },
        { "kind": "block", "type": "math_trig" },
        { "kind": "block", "type": "math_number_property" },
        { "kind": "block", "type": "math_round" },
        { "kind": "block", "type": "math_on_list" },
        { "kind": "block", "type": "math_modulo" },
        { "kind": "block", "type": "math_constrain" },
        { "kind": "block", "type": "math_random_int" },
        { "kind": "block", "type": "math_random_float" }
      ]
    },
    {
      "kind": "category",
      "name": "Bitwise",
      "colour": "#999999",
      "contents": [
        { "kind": "block", "type": "bitwise_operation" },
        { "kind": "block", "type": "bitwise_not" },
        { "kind": "block", "type": "bitwise_testbit" },
        { "kind": "block", "type": "bitwise_setbit" },
        { "kind": "block", "type": "bitwise_clearbit" },
        { "kind": "block", "type": "bitwise_togglebit" },
        { "kind": "block", "type": "bitwise_mask" },
        { "kind": "block", "type": "bitwise_rotate" },
        { "kind": "block", "type": "bitwise_extract" }
      ]
    },
    {
      "kind": "category",
      "name": "Text",
      "categorystyle": "text_category",
      "contents": [
        { "kind": "block", "type": "text" },
        { "kind": "block", "type": "lego_text_multiline" },
        { "kind": "block", "type": "text_join" },
        { "kind": "block", "type": "text_append" },
        { "kind": "block", "type": "text_length" },
        { "kind": "block", "type": "text_isEmpty" },
        { "kind": "block", "type": "text_indexOf" },
        { "kind": "block", "type": "text_charAt" },
        { "kind": "block", "type": "text_getSubstring" },
        { "kind": "block", "type": "text_changeCase" },
        { "kind": "block", "type": "text_trim" },
        // { "kind": "block", "type": "text_print" },  // the standard Print block use an Alert Winddow which conflict with serial communication
        { "kind": "block", "type": "text_prompt_ext" }
      ]
    },
    {
      "kind": "category",
      "name": "Lists",
      "categorystyle": "list_category",
      "contents": [
        { "kind": "block", "type": "lists_create_empty" },
        { "kind": "block", "type": "lists_create_with" },
        { "kind": "block", "type": "lists_repeat" },
        { "kind": "block", "type": "lists_length" },
        { "kind": "block", "type": "lists_isEmpty" },
        { "kind": "block", "type": "lists_indexOf" },
        { "kind": "block", "type": "lists_getIndex" },
        { "kind": "block", "type": "lists_setIndex" },
        { "kind": "block", "type": "lists_getSublist" },
        { "kind": "block", "type": "lists_split" },
        { "kind": "block", "type": "lists_sort" }
      ]
    },
    {
      "kind": "category",
      "name": "Variables",
      "custom": "VARIABLE",
      "colour": 330
    },
    {
      "kind": "category",
      "name": "Functions",
      "custom": "PROCEDURE",
      "colour": 290
    },

    {
      "kind": "category",
      "name": "Tasks",
      "colour": "290",
      "contents": [
        { "kind": "block", "type": "task_loop_definition" },
        { "kind": "block", "type": "task_definition" },
        { "kind": "block", "type": "task_start" },
        { "kind": "block", "type": "task_stop" },
        { "kind": "block", "type": "task_is_running" },
        { "kind": "block", "type": "task_is_done" },
        { "kind": "block", "type": "task_has_error" },
        { "kind": "block", "type": "task_stop_all"},
        { "kind": "block", "type": "task_sleep" }

      ]
    },

    {
      "kind": "category",
      "name": "Control",
      "colour": "180",
      "contents": [
        {
          "kind": "category",
          "name": "Loop, Wait",
          "contents": [
            { "kind": "block", "type": "loop_forever",
              "inputs": {
                "COND": {
                  "shadow": {
                    "type": "logic_boolean",
                    "fields": { "BOOL": "TRUE" }
                  }
                }
              }
            },
            { "kind": "block", "type": "yield" },
            {
              "kind": "block",
              "type": "lego_wait_time",
              "inputs": {
                "SECS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1.00 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_wait_until",
              "inputs": {
                "COND": {
                  "shadow": {
                    "type": "logic_boolean"
                  }
                }
              }
            }
          ]
        },
        {
          "kind": "category",
          "name": "Devices",
          "contents": [
            { "kind": "block", "type": "device_optional" },
            { "kind": "block", "type": "device_connected" }
          ]
        },
        {
          "kind": "category",
          "name": "Interactive Control",
          "contents": [
            { "kind": "block", "type": "lego_button_event" },
            { "kind": "block", "type": "display_value" },
            { "kind": "block", "type": "interactive_value" },
            { "kind": "block", "type": "interactive_slider"},
            { "kind": "block", "type": "format_number"},
            {
              "kind": "block",
              "type": "lego_print_value",
              "inputs": {
                "VALUE": {
                  "shadow": {
                    "type": "text",
                    "fields": { "TEXT": "Hello" }
                  }
                }
              }
            },
            { "kind": "block", "type": "keyboard_key" }
          ]
        },

        {
          "kind": "category",
          "name": "One Shot",
          "contents": [
            {
              "kind": "block",
              "type": "ons_rising",
              "inputs": {
                "BOOL": {
                  "shadow": {
                    "type": "logic_boolean",
                    "fields": { "BOOL": "TRUE" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "ons_falling",
              "inputs": {
                "BOOL": {
                  "shadow": {
                    "type": "logic_boolean",
                    "fields": { "BOOL": "TRUE" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "val_changed",
              "inputs": {
                "VALUE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            }
          ]
        },

        {
          "kind": "category",
          "name": "Timers",
          "contents": [
            {
              "kind": "block",
              "type": "after_time_do",
              "inputs": {
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 5
                    }
                  }
                }
              }
            },

            {
              "kind": "block",
              "type": "after_named_time_do",
              "inputs": {
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 5
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "cancel_named_timer"
            },
            {
              "kind": "block",
              "type": "named_timer_done"
            },
            {
              "kind": "block",
              "type": "named_timer_running"
            },
            {
              "kind": "block",
              "type": "named_timer_elapsed"
            },
            {
              "kind": "block",
              "type": "named_timer_remaining"
            }
          ]
        },
        {
          "kind": "category",
          "name": "Counters",
          "contents": [
            { "kind": "block", "type": "counter_dir" },
            {
              "kind": "block",
              "type": "counter_block",
              "inputs": {
                "DIR": {
                  "shadow": {
                    "type": "counter_dir",
                    "fields": { "COUNTDIR": "UP" }
                  }
                },
                "PRESET": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 5
                    }
                  }
                },
                "TRIGGER": {
                  "shadow": {
                    "type": "logic_boolean",
                    "fields": {
                      "BOOL": "FALSE"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "counter_reset"
            },
            {
              "kind": "block",
              "type": "counter_set",
              "inputs": {
                "VALUE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 0
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "counter_get"
            }
          ]
        }        
      ]
    },

    {
      "kind": "category",
      "name": "Messaging",
      "colour": "200",
      "contents": [
        {
          "kind": "category",
          "name": "Between apps",
          "colour": "180",
          "contents": [
            { "kind": "block", "type": "topic_publish", "inputs": {
                "PAYLOAD": { "shadow": { "type": "text", "fields": { "TEXT": "Run" } } },
                "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "msg" } } } } },
            { "kind": "block", "type": "topic_has_new", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "msg" } } } } },
            { "kind": "block", "type": "topic_read", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "msg" } } } } },
            { "kind": "block", "type": "topic_wait", "inputs": {
                "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "msg" } } },
                "MS": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } } } },
            { "kind": "block", "type": "topic_clear", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "msg" } } } } },
            { "kind": "block", "type": "topic_clear_all" }
          ]
        },
        {
          "kind": "category",
          "name": "MQTT",
          "colour": "200",
          "contents": [
            { "kind": "block", "type": "mqtt_connect", "inputs": {
                "ADDRESS": { "shadow": { "type": "text", "fields": { "TEXT": "wss://homeassistant.local:8884" } } },
                "USER": { "shadow": { "type": "text", "fields": { "TEXT": "" } } } } },
            { "kind": "block", "type": "mqtt_connected" },
            { "kind": "block", "type": "mqtt_disconnect" },
            { "kind": "block", "type": "mqtt_subscribe", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/#" } } } } },
            { "kind": "block", "type": "mqtt_unsubscribe", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/#" } } } } },
            { "kind": "block", "type": "mqtt_publish", "inputs": {
                "PAYLOAD": { "shadow": { "type": "text", "fields": { "TEXT": "Run" } } },
                "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/msg" } } } } },
            { "kind": "block", "type": "mqtt_has_new", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/msg" } } } } },
            { "kind": "block", "type": "mqtt_read", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/msg" } } } } },
            { "kind": "block", "type": "mqtt_wait", "inputs": {
                "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/msg" } } },
                "MS": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } } } },
            { "kind": "block", "type": "mqtt_last_topic" },
            { "kind": "block", "type": "mqtt_json_field", "inputs": {
                "FIELD": { "shadow": { "type": "text", "fields": { "TEXT": "temperature" } } },
                "JSON": { "shadow": { "type": "text", "fields": { "TEXT": "{\"temperature\":21.5}" } } } } },
            { "kind": "block", "type": "mqtt_clear", "inputs": { "TOPIC": { "shadow": { "type": "text", "fields": { "TEXT": "lego/msg" } } } } },
            { "kind": "block", "type": "mqtt_clear_all" }
          ]
        }
      ]
    },

    {
      "kind": "category",
      "name": "HMI",
      "colour": "260",
      "contents": [
        { "kind": "label", "text": "HMI screen: Program | HMI bar above (F9)" },
        { "kind": "block", "type": "hmi_set", "inputs": { "VALUE": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } } } },
        { "kind": "block", "type": "hmi_change", "inputs": { "DELTA": { "shadow": { "type": "math_number", "fields": { "NUM": 1 } } } } },
        { "kind": "block", "type": "hmi_get" },
        { "kind": "block", "type": "hmi_changed" },
        { "kind": "block", "type": "hmi_wait", "inputs": { "MS": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } } } },
        { "kind": "block", "type": "hmi_button" }
      ]
    },

    {
      "kind": "category",
      "name": "Gamepad",
      "colour": "210",
      "contents": [
        { "kind": "category", "name": "Input", "colour": "210", "contents": [
            { "kind": "block", "type": "gamepad_button", "fields": { "BUTTON": "cross" } },
            { "kind": "block", "type": "gamepad_stick" },
            { "kind": "block", "type": "gamepad_trigger", "fields": { "TRIGGER": "r2" } },
            { "kind": "block", "type": "gamepad_wait_button", "fields": { "BUTTON": "cross" } },
            { "kind": "block", "type": "dualsense_touching" },
            { "kind": "block", "type": "dualsense_touch_position" }
          ]
        },
        { "kind": "category", "name": "Motion", "colour": "210", "contents": [
            { "kind": "block", "type": "dualsense_tilt" },
            { "kind": "block", "type": "dualsense_tilt_zero" },
            { "kind": "block", "type": "dualsense_shaken" },
            { "kind": "block", "type": "dualsense_heading" },
            { "kind": "block", "type": "dualsense_heading_reset" },
            { "kind": "category", "name": "Advanced", "colour": "210", "contents": [
                { "kind": "block", "type": "dualsense_turning_speed" },
                { "kind": "block", "type": "dualsense_acceleration" }
              ]
            }
          ]
        },
        { "kind": "category", "name": "Output", "colour": "210", "contents": [
            { "kind": "block", "type": "gamepad_rumble", "inputs": { "STRONG": { "shadow": { "type": "math_number", "fields": { "NUM": 50 } } }, "WEAK": { "shadow": { "type": "math_number", "fields": { "NUM": 50 } } }, "MS": { "shadow": { "type": "math_number", "fields": { "NUM": 300 } } } } },
            { "kind": "block", "type": "gamepad_rumble_stop" },
            { "kind": "block", "type": "dualsense_lightbar" },
            { "kind": "block", "type": "dualsense_lightbar_rgb", "inputs": { "R": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } }, "G": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } }, "B": { "shadow": { "type": "math_number", "fields": { "NUM": 255 } } } } },
            { "kind": "block", "type": "dualsense_player_leds", "inputs": { "COUNT": { "shadow": { "type": "math_number", "fields": { "NUM": 1 } } } } },
            { "kind": "block", "type": "dualsense_mute_led" },
            { "kind": "block", "type": "dualsense_trigger_resistance", "fields": { "TRIGGER": "r2" }, "inputs": { "START": { "shadow": { "type": "math_number", "fields": { "NUM": 20 } } }, "STRENGTH": { "shadow": { "type": "math_number", "fields": { "NUM": 60 } } } } },
            { "kind": "block", "type": "dualsense_trigger_weapon", "fields": { "TRIGGER": "r2" }, "inputs": { "START": { "shadow": { "type": "math_number", "fields": { "NUM": 30 } } }, "END": { "shadow": { "type": "math_number", "fields": { "NUM": 60 } } }, "STRENGTH": { "shadow": { "type": "math_number", "fields": { "NUM": 100 } } } } },
            { "kind": "block", "type": "dualsense_trigger_vibration", "fields": { "TRIGGER": "r2" }, "inputs": { "START": { "shadow": { "type": "math_number", "fields": { "NUM": 10 } } }, "STRENGTH": { "shadow": { "type": "math_number", "fields": { "NUM": 60 } } }, "HZ": { "shadow": { "type": "math_number", "fields": { "NUM": 20 } } } } },
            { "kind": "block", "type": "dualsense_trigger_off", "fields": { "TRIGGER": "both" } }
          ]
        },
        { "kind": "category", "name": "Misc", "colour": "210", "contents": [
            { "kind": "block", "type": "gamepad_deadzone", "inputs": { "PERCENT": { "shadow": { "type": "math_number", "fields": { "NUM": 8 } } } } },
            { "kind": "block", "type": "gamepad_response" },
            { "kind": "block", "type": "dualsense_battery" }
          ]
        }
      ]
    },

    {"kind": "category", "name": "Int. A", "colour": 35, "contents": [
        {
          "kind": "category",
          "name": "Input",
          "contents": [
            {
              "kind": "block",
              "type": "legoa2_inp_on",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_inputnum",
                    "fields": { "NUM": "6" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legoa2_inp_rot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_inputnum",
                    "fields": { "NUM": "6" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legoa2_out_resetrot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_inputnum",
                    "fields": { "NUM": "6" }
                  }
                },
                "COUNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legoa2_inp_count",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_inputnum",
                    "fields": { "NUM": "6" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legoa2_inp_count_reset",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_inputnum",
                    "fields": { "NUM": "6" }
                  }
                },
                "COUNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            }                 
          ]
        },
        {
          "kind": "category",
          "name": "Output",
          "contents": [
            {
              "kind": "block",
              "type": "legoa2_out",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_outportnum",
                    "fields": { "NUM": "0" }
                  }
                },
                "STATE": {
                  "shadow": {
                    "type": "Legoa_onoff",
                    "fields": { "STATE": "TRUE" }
                  }
                }
              }
            },        
            {
              "kind": "block",
              "type": "legoa2_out_offall",
            },
            {
              "kind": "block",
              "type": "legoa2_out_pwm",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_outportnum",
                    "fields": { "NUM": "0" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                }
              }
            },        
            {
              "kind": "block",
              "type": "legoa2_combo_pwm",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legoa_comboalpha",
                    "fields": { "LETTER": "0" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "DIR": {
                  "shadow": {
                    "type": "Legoa_dir",
                    "fields": { "NUM": "0" }
                  }
                }
              }
            }
          ]
        },
        {
          "kind": "category",
          "name": "PF IR",
          "contents": [
            { "kind": "block", "type": "Legopf_channel" },
            { "kind": "block", "type": "Legopf_output" },
            { "kind": "block", "type": "Legopf_pwm" },
            {
              "kind": "block",
              "type": "legopf_single",
              "inputs": {
                "CHANNEL": {
                  "shadow": {
                    "type": "Legopf_channel",
                    "fields": { "CHANNEL": "0" }
                  }
                },
                "OUTPUT": {
                  "shadow": {
                    "type": "Legopf_output",
                    "fields": { "OUTPUT": "0" }
                  }
                },
                "PWM": {
                  "shadow": {
                    "type": "Legopf_pwm",
                    "fields": { "PWM": "4" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legopf_combo",
              "inputs": {
                "CHANNEL": {
                  "shadow": {
                    "type": "Legopf_channel",
                    "fields": { "CHANNEL": "0" }
                  }
                },
                "PWM_B": {
                  "shadow": {
                    "type": "Legopf_pwm",
                    "fields": { "PWM": "4" }
                  }
                },
                "PWM_R": {
                  "shadow": {
                    "type": "Legopf_pwm",
                    "fields": { "PWM": "4" }
                  }
                }
              }
            }
          ]
        }        
      ]
    },

    {
      "kind": "category",
      "name": "Int. B",
      "colour": "20",
      "contents": [
        {
          "kind": "category",
          "name": "Input",
          "contents": [
            {
              "kind": "block",
              "type": "lego_inp_on",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_inp_val",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_inp_tempf",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_inp_tempc",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_inp_rot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_resetrot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                },
                "COUNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_inp_count",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_inp_count_reset",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1 }
                  }
                },
                "COUNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            }                        

          ]
        },
        {
          "kind": "category",
          "name": "Output Single Port",
          "contents": [
            { "kind": "block", "type": "Legob_outportalpha" },
            {
              "kind": "block",
              "type": "lego_out",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },

            {
              "kind": "block",
              "type": "lego_out_pow",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 7 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_onfor",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                },
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                }
              }
            }
 
          ]
        },
        {
          "kind": "category",
          "name": "Output Multi Ports",
          "contents": [
            {
              "kind": "block",
              "type": "lego_multi_out"
            },
            {
              "kind": "block",
              "type": "lego_multi_pow",
              "inputs": {
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 7
                    }
                  }
                }
              }              
            },
            {
              "kind": "block",
              "type": "lego_out_offall",
            }
          ]
        },
        {
          "kind": "category",
          "name": "VLL",
          "contents": [
            {
              "kind": "block",
              "type": "legob_vll_senddata",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                },
                "DATA": {
                  "shadow": {
                    "type": "Rcx_VllMicroScout",
                    "fields": { "CODE": "4" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legob_vll_preamblems",
              "inputs": {
                "MS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1000 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "legob_vll_unitms",
              "inputs": {
                "MS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 20 }
                  }
                }
              }
            },
            { "kind": "block", "type": "Rcx_VllMicroScout" },
            { "kind": "block", "type": "Rcx_VllCodePilot" }
          ]
        },        
        {
          "kind": "category",
          "name": "Obsolete",
          "contents": [
            {
              "kind": "block",
              "type": "lego_out_on",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_onl",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_onr",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_off",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_float",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_rev",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_l",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_out_r",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Legob_outportalpha",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lego_multi_out_on"
            },
            {
              "kind": "block",
              "type": "lego_multi_out_off"
            },
            {
              "kind": "block",
              "type": "lego_multi_out_float"
            },
            {
              "kind": "block",
              "type": "lego_multi_out_Rev"
            },
            {
              "kind": "block",
              "type": "lego_multi_out_L"
            },
            {
              "kind": "block",
              "type": "lego_multi_out_R"
            }

          ]
        }
      ]
    },
    {
      "kind": "category",
      "name": "RCX/CM",
      "colour": 20,
      "contents": [
        { "kind": "category", "name": "Motors", "colour": 20, "contents": [
            { "kind": "block", "type": "Rcx_MotPort" },
            {
              "kind": "block",
              "type": "rcx_mot_on",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "rcx_mot_off",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "rcx_mot_float",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "rcx_mot_flip",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "rcx_mot_f",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "rcx_mot_r",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "rcx_mot_pow",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Rcx_MotPort",
                    "fields": { "LETTER": "1" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 7 }
                  }
                }
              }
            }
          ]
        },
        { "kind": "category", "name": "Sensors Config", "colour": 20, "contents": [
            {
              "kind": "block",
              "type": "rcx_sensortype",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Rcx_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }            
              } 
            },
            {
              "kind": "block",
              "type": "rcx_sensormode",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Rcx_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }            
              } 
            },            {
              "kind": "block",
              "type": "rcx_sensorclear",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Rcx_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }            
              } 
            }                       

          ]
        },
        { "kind": "category", "name": "Sensors Values", "colour": 20, "contents": [
            {
              "kind": "block",
              "type": "rcx_getval"
            },
            {
              "kind": "block",
              "type": "rcx_getinpval",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "Rcx_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }            
              }
            }

          ]
        },
        { "kind": "category", "name": "Misc", "colour": 20, "contents": [
            {
              "kind": "block",
              "type": "rcx_snd",
              "inputs": {
                "SOUND": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 1
                    }
                  }
                }
              }              
            },
            {
              "kind": "block",
              "type": "rcx_prog",
              "inputs": {
                "PROG": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {"NUM": 1},
                    "min": 1,
                    "max": 5,
                    "precision": 1
                  }
                }
              }              
            },
            {
              "kind": "block",
              "type": "rcx_starttask",
              "inputs": {
                "TASK": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {"NUM": 0},
                    "min": 0,
                    "max": 9,
                    "precision": 1
                  }
                }
              }              
            },
            {
              "kind": "block",
              "type": "rcx_stoptask",
              "inputs": {
                "TASK": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {"NUM": 0},
                    "min": 0,
                    "max": 9,
                    "precision": 1
                  }
                }
              }              
            },
            {
              "kind": "block",
              "type": "rcx_stopall"
            },
            {
              "kind": "block",
              "type": "rcx_pwroff"
            },
            {
              "kind": "block",
              "type": "rcx_alive"
            },
            {
              "kind": "block",
              "type": "rcx_ishandsetkeypressed"
            }                                
          ]
        },
        { "kind": "category", "name": "Messages", "colour": 20, "contents": [
            {
              "kind": "block",
              "type": "rcx_msg",
              "inputs": {
                "MSG": { "shadow": { "type": "math_number", "fields": { "NUM": 1 } } }
              }
            },
            {
              "kind": "block",
              "type": "rcx_msg_send_wait",
              "inputs": {
                "MSG": { "shadow": { "type": "math_number", "fields": { "NUM": 1 } } },
                "TIMEOUT": { "shadow": { "type": "math_number", "fields": { "NUM": 2000 } } }
              }
            },
            {
              "kind": "block",
              "type": "rcx_msg_wait",
              "inputs": {
                "TIMEOUT": { "shadow": { "type": "math_number", "fields": { "NUM": 5000 } } }
              }
            },
            { "kind": "block", "type": "rcx_msg_received" },
            { "kind": "block", "type": "rcx_msg_read" },
            { "kind": "block", "type": "rcx_msg_clear" }
          ]
        },
        { "kind": "category", "name": "Firmware", "colour": 20, "contents": [
            { "kind": "block", "type": "rcx_fw_upload" },
            { "kind": "block", "type": "rcx_fw_installed" },
            { "kind": "block", "type": "rcx_fw_version" },
            { "kind": "block", "type": "rcx_fw_progress" }
          ]
        },
        { "kind": "category", "name": "USB Tower", "colour": 20, "contents": [
            { "kind": "block", "type": "rcx_tower_setmode" },
            { "kind": "block", "type": "rcx_tower_setrange" },
            { "kind": "block", "type": "rcx_tower_reset" },
            { "kind": "block", "type": "rcx_tower_getmode" },
            { "kind": "block", "type": "rcx_tower_getrange" },
            { "kind": "block", "type": "rcx_tower_power" }
          ]
        },
        { "kind": "category", "name": "VLL", "colour": 20, "contents": [
            {
              "kind": "block",
              "type": "rcx_send_vll",
              "inputs": {
                "VLLCODE": {
                  "shadow": {
                    "type": "Rcx_VllMicroScout",
                    "fields": { "CODE": "4" }
                  }
                },
                "DELAY": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 10000,
                      "precision": 1
                    },
                    "fields": { "NUM": 150 }
                  }
                }
              }
            },
            { "kind": "block", "type": "Rcx_VllMicroScout" },
            { "kind": "block", "type": "Rcx_VllCodePilot" }
          ]
        }

      ]
    },
    {
      "kind": "category",
      "name": "NXT",
      "colour": "#0040d6",
      "contents": [
        { "kind": "category", "name": "Motors", "colour": "#0040d6", "contents": [
            { "kind": "block", "type": "Nxt_MotPort" },
            {
              "kind": "block",
              "type": "nxt_mot_pow",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": -100,
                      "max": 100,
                      "precision": 1
                    },
                    "fields": { "NUM": 80 }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_mot_speed",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": -100,
                      "max": 100,
                      "precision": 1
                    },
                    "fields": { "NUM": 50 }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_mot_gotopos",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": -100,
                      "max": 100,
                      "precision": 1
                    },
                    "fields": { "NUM": 50 }
                  }
                },
                "GOTO": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 1275068415,
                      "precision": 1
                    },
                    "fields": { "NUM": 720 }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_reset_motor_position",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_get_output_state",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            }					 		
          ]
        },
        { "kind": "category", "name": "Sensors", "colour": "#0040d6", "contents": [
            { "kind": "block", "type": "Nxt_InpPort" },
            { "kind": "block", "type": "Nxt_SensorType" },
            { "kind": "block", "type": "Nxt_SensorMode" },
            { "kind": "block", "type": "Nxt_SensorStdColor" },
            {
              "kind": "block",
              "type": "nxt_set_input_mode",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                },
                "INPUTTYPE": {
                  "shadow": {
                    "type": "Nxt_SensorType",
                    "fields": { "SENSORTYPE": "1" }
                  }
                },
                "INPUTMODE": {
                  "shadow": {
                    "type": "Nxt_SensorMode",
                    "fields": { "SENSORMODE": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_reset_input_scaled_value",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "nxt_get_input_values",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_get_ultrasonic_cm",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_lstransaction",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "Nxt_InpPort",
                    "fields": { "INPPORT": "0" }
                  }
                },
                "RX_LENGTH": {
                    "shadow": {
                      "type": "math_number_constrained",
                      "extraState": {
                        "min": 0,
                        "max": 16,
                        "precision": 1
                      },
                      "fields": {"NUM": 1}
                    }
                  },
                "TX_BYTES": {
                  "block": {
                    "type": "lists_create_with",
                    "extraState": {
                    "itemCount": 2
                    },
                    "inputs": {
                      "ADD0": {
                        "block": {
                          "type": "math_number",
                          "fields": {
                            "NUM": 2
                          }
                        }
                      },
                      "ADD1": {
                        "block": {
                          "type": "math_number",
                          "fields": {
                            "NUM": 66
                          }
                        }
                      }
                    }
                  }
                }
              }
            }

          ]
        },
        { "kind": "category", "name": "Misc", "colour": "#0040d6", "contents": [
            { "kind": "block", "type": "Nxt_SoundFiles" },
            {
              "kind": "block",
              "type": "nxt_playtone",
              "inputs": {
                "FREQ": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 200,
                      "max": 14000,
                      "precision": 1
                    },
                    "fields": {
                      "NUM": 200
                    }
                  }
                },
                "DURATION": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 100000000,
                      "precision": 1
                    },
                    "fields": {"NUM": 1000}
                  }
                }
              }              
            },
            {
              "kind": "block",
              "type": "nxt_playsoundfile",
              "inputs": {
                "FILENAME": {
                  "shadow": {
                    "type": "Nxt_SoundFiles",
                    "fields": { "SOUNDFILE": "! Startup.rso" }
                  }
                }
              }            
            },
            {"kind": "block", "type": "nxt_stopplaysound"},
            {"kind": "block", "type": "nxt_keepalive" },
            {
              "kind": "block",
              "type": "nxt_startstopprogram",
              "inputs": {
                "FILENAME": {
                  "shadow": {
                    "type": "text",
                    "fields": { "TEXT": "DemoV2.rxe" }
                  }
                }
              }            
            },
            {"kind": "block", "type": "nxt_get_battery_level" }
          ]
        },
        { "kind": "category", "name": "Messages", "colour": "#0040d6", "contents": [
            { "kind": "block", "type": "Nxt_Mailbox" },
            {
              "kind": "block",
              "type": "nxt_message_write",
              "inputs": {
                "MAILBOX": {
                  "shadow": {
                    "type": "Nxt_Mailbox",
                    "fields": { "NXTMAILBOX": "0" }
                  }
                },
                "VALUE": {
                  "shadow": {
                    "type": "text",
                    "fields": { "TEXT": "Hello, NXT!" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "nxt_message_read",
              "inputs": {
                "MAILBOX": {
                  "shadow": {
                    "type": "Nxt_Mailbox",
                    "fields": { "NXTMAILBOX": "0" }
                  }
                }
                
              }
            }
          ]
        }        
      ]
    },
    {"kind": "category", "name": "WeDo 1.0", "colour": 40, "contents": [
        { "kind": "block", "type": "wedo1_tiltval" },
        {
          "kind": "block",
          "type": "wedo1_tilt",
          "inputs": {
            "PORT": {
              "shadow": {
                "type": "wedo1_portinp",
                "fields": { "LETTER": "1" }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "wedo1_tiltraw",
          "inputs": {
            "PORT": {
              "shadow": {
                "type": "wedo1_portinp",
                "fields": { "LETTER": "1" }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "wedo1_distance",
          "inputs": {
            "PORT": {
              "shadow": {
                "type": "wedo1_portinp",
                "fields": { "LETTER": "1" }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "wedo1_distanceraw",
          "inputs": {
            "PORT": {
              "shadow": {
                "type": "wedo1_portinp",
                "fields": { "LETTER": "1" }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "wedo1_motor",
          "inputs": {
            "PORT": {
              "shadow": {
                "type": "wedo1_motport",
                "fields": { "LETTER": "1" }
              }
            },
            "SPEED": {
              "shadow": {
                "type": "math_number",
                "fields": { "NUM": 100 }
              }
            }

          }
        },
        {
          "kind": "block",
          "type": "wedo1_motorstop",
        }
      ]
    },
    {"kind": "category", "name": "WeDo 2.0", "colour": 90, "contents": [
        {
          "kind": "category",
          "name": "Input",
          "contents": [
            {
              "kind": "block",
              "type": "wedo2_get_distance",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "wedo2_ports",
                    "fields": { "WEDO2PORTS": "1" }
                  }
                }
              }
            },            
            {
              "kind": "block",
              "type": "wedo2_get_tilt",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "wedo2_ports",
                    "fields": { "WEDO2PORTS": "1" }
                  }
                }
              }
            },             
            {
              "kind": "block",
              "type": "wedo2_isButtonPressed",
              "inputs": {}
            }            
          ]
        },
        {
          "kind": "category",
          "name": "Output",
          "contents": [
            {
              "kind": "block",
              "type": "wedo2_mot_power",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "wedo2_ports",
                    "fields": { "WEDO2PORTS": "1" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "wedo2_mot_stop",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "wedo2_ports",
                    "fields": { "WEDO2PORTS": "1" }
                  }
                },
                "BRAKE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "wedo2_mot_time",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "wedo2_ports",
                    "fields": { "WEDO2PORTS": "1" }
                  }
                },
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1000 }
                  }
                },
                "POWER": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                },
                "BRAKE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "wedo2_led",
              "inputs": {
                "COLOR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 10 }
                  }
                }
              }
            }
          ]
        }
      ]
    },

    {"kind": "category", "name": "VLL Serial", "colour": 50, "contents": [
        {
          "kind": "block",
          "type": "vll_senddata",
          "inputs": {
            "DATA": {
              "shadow": {
                "type": "math_number",
                "fields": { "NUM": 6 }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "vll_preamblems",
          "inputs": {
            "MS": {
              "shadow": {
                "type": "math_number",
                "fields": { "NUM": 1000 }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "vll_unitms",
          "inputs": {
            "MS": {
              "shadow": {
                "type": "math_number",
                "fields": { "NUM": 20 }
              }
            }
          }
        },
        { "kind": "block", "type": "Rcx_VllMicroScout" },
        { "kind": "block", "type": "Rcx_VllCodePilot" }        
      ]
    },

    {"kind": "category", "name": "LPF2", "colour": 80, "contents": [
        {
          "kind": "category",
          "name": "Input",
          "contents": [
            {
              "kind": "block",
              "type": "lpf2_get_rot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                }
              }
            },            
            {
              "kind": "block",
              "type": "lpf2_get_distance",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                }
              }
            },            
            {
              "kind": "block",
              "type": "lpf2_get_color",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                }
              }
            },            
            {
              "kind": "block",
              "type": "lpf2_get_tilt",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "AXIS": {
                    "shadow": {
                      "type": "lpf2_axis",
                      "fields": { "LPF2AXIS": "0" }
                    }
                  }

              }
            },
            {
              "kind": "block",
              "type": "lpf2_ishandsetkeypressed"
            }               
          ]
        },
        {
          "kind": "category",
          "name": "Output",
          "contents": [
            {
              "kind": "block",
              "type": "lpf2_mot_power",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_mot_stop",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "BRAKE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_mot_speed",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                },
                "MAXPWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 100 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_reset_rot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "COUNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 0 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_mot_angle",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "ANGLE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 360 }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                },
                "ENDSTATE": {
                  "shadow": {
                    "type": "lpf2_endstate",
                    "fields": { "LPF2ENDSTATE": "127" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_mot_goto",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "POS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 100 }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                },
                "ENDSTATE": {
                  "shadow": {
                    "type": "lpf2_endstate",
                    "fields": { "LPF2ENDSTATE": "127" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_mot_time",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1000 }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 50 }
                  }
                },
                "ENDSTATE": {
                  "shadow": {
                    "type": "lpf2_endstate",
                    "fields": { "LPF2ENDSTATE": "127" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_mot_ramp",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": { "LPF2PORTS": "A" }
                  }
                },
                "MS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 1000 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_sync_port",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": {
                      "LPF2PORTS": "AB"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_tank_power",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": {
                      "LPF2PORTS": "AB"
                    }
                  }
                },
                "PWR1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "PWR2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_tank_speed",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": {
                      "LPF2PORTS": "AB"
                    }
                  }
                },
                "SPEED1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "SPEED2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "MAXPWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 100
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_tank_angle",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": {
                      "LPF2PORTS": "AB"
                    }
                  }
                },
                "ANGLE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 360
                    }
                  }
                },
                "SPEED1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "SPEED2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "ENDSTATE": {
                  "shadow": {
                    "type": "lpf2_endstate",
                    "fields": {
                      "LPF2ENDSTATE": "127"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_tank_time",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": {
                      "LPF2PORTS": "AB"
                    }
                  }
                },
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 1000
                    }
                  }
                },
                "SPEED1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "SPEED2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "ENDSTATE": {
                  "shadow": {
                    "type": "lpf2_endstate",
                    "fields": {
                      "LPF2ENDSTATE": "127"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_tank_goto",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "lpf2_ports",
                    "fields": {
                      "LPF2PORTS": "AB"
                    }
                  }
                },
                "POS1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 100
                    }
                  }
                },
                "POS2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 100
                    }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "ENDSTATE": {
                  "shadow": {
                    "type": "lpf2_endstate",
                    "fields": {
                      "LPF2ENDSTATE": "127"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_tank_reset_rot",
              "inputs": {
                "PORT": { "shadow": { "type": "lpf2_ports", "fields": { "LPF2PORTS": "AB" } } },
                "POS1": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } },
                "POS2": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_hubled",
              "inputs": {
                "COLOR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 10 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_techm_light",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 1,
                      "max": 6,
                      "precision": 1
                    },
                    "fields": { "NUM": 1 }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 100,
                      "precision": 1
                    },
                    "fields": { "NUM": 100 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_techm_lights",
              "inputs": {
                "PORTS": {
                  "block": {
                    "type": "lists_create_with",
                    "extraState": {
                    "itemCount": 2
                    },
                    "inputs": {
                      "ADD0": {
                        "block": {
                          "type": "math_number",
                          "fields": {
                            "NUM": 1
                          }
                        }
                      },
                      "ADD1": {
                        "block": {
                          "type": "math_number",
                          "fields": {
                            "NUM": 4
                          }
                        }
                      }
                    }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 100,
                      "precision": 1
                    },
                    "fields": { "NUM": 100 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "lpf2_techm_lightsoff"
            }
          ]
        },
        {
          "kind": "category",
          "name": "Misc",
          "contents": [
            {
              "kind": "block",
              "type": "lpf2_sethubname",
              "inputs": {
                "HUBNAME": {
                  "shadow": {
                    "type": "text",
                    "fields": { "TEXT": "MyLpf2Hub" }
                  }
                }
              }
            }

          ]
        },
        {
          "kind": "category",
          "name": "Mario",
          "contents": [
            { "kind": "block", "type": "lpf2_mario_barcode_new" },
            { "kind": "block", "type": "lpf2_mario_last_barcode" },
            { "kind": "block", "type": "lpf2_mario_barcode" },
            { "kind": "block", "type": "lpf2_mario_color" },
            {
              "kind": "block",
              "type": "lpf2_mario_color_check",
              "inputs": {
                "COLOR": { "shadow": { "type": "lpf2_mario_colors", "fields": { "MARIOCOLOR": "21" } } }
              }
            },
            { "kind": "block", "type": "lpf2_mario_colors", "fields": { "MARIOCOLOR": "21" } },
            {
              "kind": "block",
              "type": "lpf2_mario_rgb",
              "inputs": {
                "CH": { "shadow": { "type": "lpf2_mario_rgb_ch", "fields": { "MARIORGB": "0" } } }
              }
            },
            { "kind": "block", "type": "lpf2_mario_pants" },
            { "kind": "block", "type": "lpf2_mario_pants_type", "fields": { "MARIOPANTS": "33" } },
            {
              "kind": "block",
              "type": "lpf2_mario_accel",
              "inputs": {
                "AXIS": { "shadow": { "type": "lpf2_axis", "fields": { "LPF2AXIS": "0" } } }
              }
            },
            { "kind": "block", "type": "lpf2_mario_gesture_check" },
            { "kind": "block", "type": "lpf2_mario_gesture" }
          ]
        }
      ]
    },

    {
      "kind": "category",
      "name": "Spike",
      "colour": 200,
      "contents": [
        {
          "kind": "category",
          "name": "Input",
          "contents": [
            {
              "kind": "block",
              "type": "spike_get_color",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_colorname",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_reflection",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_rgb",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_distance",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_force",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_force_pressed",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_rot",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_motor",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_is_attached",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_tilt",
              "inputs": {
                "AXIS": {
                  "shadow": {
                    "type": "spike_tiltaxis",
                    "fields": {
                      "SPIKETILT": "0"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_accel",
              "inputs": {
                "AXIS": {
                  "shadow": {
                    "type": "spike_axis",
                    "fields": {
                      "SPIKEAXIS": "0"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_gyro",
              "inputs": {
                "AXIS": {
                  "shadow": {
                    "type": "spike_axis",
                    "fields": {
                      "SPIKEAXIS": "0"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_get_battery"
            },
            {
              "kind": "block",
              "type": "spike_button"
            },
            {
              "kind": "block",
              "type": "spike_colors"
            }
          ]
        },
        {
          "kind": "category",
          "name": "Output",
          "contents": [
            {
              "kind": "block",
              "type": "spike_helper_upload",
              "inputs": {
                "SLOT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 19
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_helper_stop"
            },
            {
              "kind": "block",
              "type": "spike_mot_power",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_speed",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_angle",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "ANGLE": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 360
                    }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "STOP": {
                  "shadow": {
                    "type": "spike_stopmode",
                    "fields": {
                      "SPIKESTOP": "1"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_time",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "TIME": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 1000
                    }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "STOP": {
                  "shadow": {
                    "type": "spike_stopmode",
                    "fields": {
                      "SPIKESTOP": "1"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_goto",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "POS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 0
                    }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "DIR": {
                  "shadow": {
                    "type": "spike_direction",
                    "fields": {
                      "SPIKEDIR": "2"
                    }
                  }
                },
                "STOP": {
                  "shadow": {
                    "type": "spike_stopmode",
                    "fields": {
                      "SPIKESTOP": "2"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_gotorel",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "POS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 0
                    }
                  }
                },
                "SPEED": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                },
                "STOP": {
                  "shadow": {
                    "type": "spike_stopmode",
                    "fields": {
                      "SPIKESTOP": "2"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_stop",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "STOP": {
                  "shadow": {
                    "type": "spike_stopmode",
                    "fields": {
                      "SPIKESTOP": "1"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_reset",
              "inputs": {
                "PORT": {
                  "shadow": {
                    "type": "spike_ports",
                    "fields": {
                      "SPIKEPORTS": "A"
                    }
                  }
                },
                "COUNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 0
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_stopall"
            },
            {
              "kind": "block",
              "type": "spike_mot_accel",
              "inputs": {
                "ACCEL": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 10000
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_mot_watchdog",
              "inputs": {
                "MS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 1000
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_matrix_pixel",
              "inputs": {
                "X": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 2
                    }
                  }
                },
                "Y": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 2
                    }
                  }
                },
                "BRIGHT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 100
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_matrix_clear"
            },
            {
              "kind": "block",
              "type": "spike_matrix_image"
            },
            {
              "kind": "block",
              "type": "spike_matrix_text",
              "inputs": {
                "TEXT": {
                  "shadow": {
                    "type": "text",
                    "fields": {
                      "TEXT": "Hi"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_beep",
              "inputs": {
                "FREQ": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 880
                    }
                  }
                },
                "MS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 200
                    }
                  }
                },
                "VOL": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_hublight",
              "inputs": {
                "COLOR": {
                  "shadow": {
                    "type": "spike_colors",
                    "fields": {
                      "SPIKECOLOR": "6"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_start_slot",
              "inputs": {
                "SLOT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 0
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_stop_slot",
              "inputs": {
                "SLOT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 0
                    }
                  }
                }
              }
            }
          ]
        },
        {
          "kind": "category",
          "name": "Message",
          "contents": [
            {
              "kind": "block",
              "type": "spike_msg_send",
              "inputs": {
                "MSG": {
                  "shadow": {
                    "type": "text",
                    "fields": {
                      "TEXT": "Ping"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_msg_available"
            },
            {
              "kind": "block",
              "type": "spike_msg_read"
            },
            {
              "kind": "block",
              "type": "spike_msg_wait",
              "inputs": {
                "PREFIX": {
                  "shadow": {
                    "type": "text",
                    "fields": {
                      "TEXT": ""
                    }
                  }
                },
                "TIMEOUT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 5
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_msg_clear"
            }
          ]
        },
        {
          "kind": "category",
          "name": "Misc",
          "contents": [
            {
              "kind": "block",
              "type": "spike_sethubname",
              "inputs": {
                "HUBNAME": {
                  "shadow": {
                    "type": "text",
                    "fields": {
                      "TEXT": "MySpike"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_upload_program",
              "inputs": {
                "SLOT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 1
                    }
                  }
                },
                "CODE": {
                  "shadow": {
                    "type": "spike_code",
                    "fields": {
                      "CODE": "print('Hello')"
                    }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "spike_code"
            },
            {
              "kind": "block",
              "type": "spike_program_running"
            },
            {
              "kind": "block",
              "type": "spike_helper_ready"
            },
            {
              "kind": "block",
              "type": "spike_set_interval",
              "inputs": {
                "MS": {
                  "shadow": {
                    "type": "math_number",
                    "fields": {
                      "NUM": 50
                    }
                  }
                }
              }
            }
          ]
        }
      ]
    },

    {"kind": "category", "name": "ToyPad", "colour": 140, "contents": [
        {
          "kind": "category",
          "name": "Tags",
          "contents": [
            {
              "kind": "block",
              "type": "tpad_get_taghex",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_region",
                    "fields": { "TPADREGION": "1" }
                  }
                }
              }
            }             
          ]
        },
        {
          "kind": "category",
          "name": "Leds",
          "contents": [
            {
              "kind": "block",
              "type": "tpad_set_led",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                },
                "ColorR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "ColorG": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "ColorB": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_set_led_cp",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_set_led_sliders",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_set_leds_sliders",
              "inputs": {}
            },            
            {
              "kind": "block",
              "type": "tpad_led_off",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_flash_led",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                },
                "ColorR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "ColorG": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "ColorB": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "T1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 10 }
                  }
                },
                "T2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 10 }
                  }
                },
                "CNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_flash_led_sliders",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                },
                "T1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 10 }
                  }
                },
                "T2": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 10 }
                  }
                },
                "CNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_flash_leds_sliders",
              "inputs": {
                "T1_C": {"shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
                "T2_C": {"shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
                "CNT_C": {"shadow": {"type": "math_number", "fields": { "NUM": 255 }}},
                "T1_L": {"shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
                "T2_L": {"shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
                "CNT_L": {"shadow": {"type": "math_number", "fields": { "NUM": 255 }}},
                "T1_R": {"shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
                "T2_R": {"shadow": {"type": "math_number", "fields": { "NUM": 10 }}},
                "CNT_R": {"shadow": {"type": "math_number", "fields": { "NUM": 255 }}}
              }
            },
            {
              "kind": "block",
              "type": "tpad_fade_led",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                },
                "ColorR": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "ColorG": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "ColorB": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 255 }
                  }
                },
                "T1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 20 }
                  }
                },
                "CNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 2 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_fade_led_sliders",
              "inputs": {
                "REGION": {
                  "shadow": {
                    "type": "tpad_regionled",
                    "fields": { "TPADREGIONLED": "0" }
                  }
                },
                "T1": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 20 }
                  }
                },
                "CNT": {
                  "shadow": {
                    "type": "math_number",
                    "fields": { "NUM": 2 }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "tpad_fade_leds_sliders",
              "inputs": {
                "T1_C": {"shadow": {"type": "math_number", "fields": { "NUM": 20 }}},
                "CNT_C": {"shadow": {"type": "math_number", "fields": { "NUM": 2 }}},
                "T1_L": {"shadow": {"type": "math_number", "fields": { "NUM": 20 }}},
                "CNT_L": {"shadow": {"type": "math_number", "fields": { "NUM": 2 }}},
                "T1_R": {"shadow": {"type": "math_number", "fields": { "NUM": 20 }}},
                "CNT_R": {"shadow": {"type": "math_number", "fields": { "NUM": 2 }}}
              }
            }                 
          ]
        }
      ]
    },
    {
      "kind": "category",
      "name": "PF IR",
      "colour": "#00c4d6",
      "contents": [
        { "kind": "block", "type": "Legopf_channel" },
        { "kind": "block", "type": "Legopf_output" },
        { "kind": "block", "type": "Legopf_pwm" },
        {
          "kind": "block",
          "type": "legopfir_single",
          "inputs": {
            "CHANNEL": {
              "shadow": {
                "type": "Legopf_channel",
                "fields": { "CHANNEL": "0" }
              }
            },
            "OUTPUT": {
              "shadow": {
                "type": "Legopf_output",
                "fields": { "OUTPUT": "0" }
              }
            },
            "PWM": {
              "shadow": {
                "type": "Legopf_pwm",
                "fields": { "PWM": "4" }
              }
            }
          }
        },
        {
          "kind": "block",
          "type": "legopfir_combo",
          "inputs": {
            "CHANNEL": {
              "shadow": {
                "type": "Legopf_channel",
                "fields": { "CHANNEL": "0" }
              }
            },
            "PWM_B": {
              "shadow": {
                "type": "Legopf_pwm",
                "fields": { "PWM": "4" }
              }
            },
            "PWM_R": {
              "shadow": {
                "type": "Legopf_pwm",
                "fields": { "PWM": "4" }
              }
            }
          }
        },
        { "kind": "block", "type": "Legopf_handsetvalue" },
        {
          "kind": "block",
          "type": "legopfir_readhandset",
          "inputs": {
            "CHANNEL": {
              "shadow": {
                "type": "Legopf_channel",
                "fields": { "CHANNEL": "0" }
              }
            },
            "OUTPUT": {
              "shadow": {
                "type": "Legopf_output",
                "fields": { "OUTPUT": "0" }
              }
            }
          }
        },
        { "kind": "block", "type": "legopfir_readgeneric" }
      ]
    },
    {
      "kind": "category",
      "name": "Cube",
      "colour": "#007dd6",
      "contents": [
				{ "kind": "block", "type": "cube_scan" },
        {
          "kind": "block",
          "type": "cube_assign",
          "inputs": {
            "MAC": {
              "shadow": {
                "type": "text",
                "fields": { "TEXT": "01:02:03:04:05:06" }
              }
            }
          }
        },
        { "kind": "block", "type": "cube_mot_power",
          "inputs": {
            "PWR": {
              "shadow": {
                "type": "math_number_constrained",
                "extraState": {
                  "min": -255,
                  "max": 255,
                  "precision": 1
                },
                "fields": { "NUM": 200 }
              }
            }
          }
        },
        { "kind": "block", "type": "cube_stop_all" },
        { "kind": "block", "type": "cube_connected" }
      ]
    },
    {
      "kind": "category",
      "name": "ESP32 io",
      "colour": "#00897b",
      "contents": [
        {
          "kind": "category",
          "name": "Config",
          "contents": [
            { "kind": "block", "type": "esp32io_cfg_input",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "4" } } } } },
            { "kind": "block", "type": "esp32io_cfg_din",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "4" } } },
                "DEBOUNCE": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 1000, "precision": 1 }, "fields": { "NUM": 10 } } }
              } },
            { "kind": "block", "type": "esp32io_cfg_ain",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_adc", "fields": { "ESPPIN": "34" } } } } },
            { "kind": "block", "type": "esp32io_cfg_dout",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "13" } } } } },
            { "kind": "block", "type": "esp32io_cfg_pwm",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "13" } } },
                "FREQ": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 10, "max": 40000, "precision": 1 }, "fields": { "NUM": 1000 } } }
              } },
            { "kind": "block", "type": "esp32io_cfg_dac",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_dac", "fields": { "ESPPIN": "25" } } } } },
            { "kind": "block", "type": "esp32io_cfg_servo",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "14" } } } } },
            { "kind": "block", "type": "esp32io_cfg_hb2",
              "inputs": {
                "IN1": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "IN2": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "17" } } }
              } },
            { "kind": "block", "type": "esp32io_cfg_hb3",
              "inputs": {
                "EN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "25" } } },
                "IN1": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "26" } } },
                "IN2": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "27" } } }
              } },
            { "kind": "block", "type": "esp32io_cfg_enc",
              "inputs": {
                "A": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "18" } } },
                "B": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "19" } } },
                "PPR": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 1, "max": 10000, "precision": 1 }, "fields": { "NUM": 7 } } },
                "GEAR": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0.01, "max": 10000, "precision": 0.01 }, "fields": { "NUM": 1 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_link",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "ENC": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "18" } } }
              } },
            { "kind": "block", "type": "esp32io_mot_calibrate",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } }
              } },
            { "kind": "block", "type": "esp32io_mot_profile",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "RPM": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 1, "max": 100000, "precision": 0.1 }, "fields": { "NUM": 120 } } },
                "MINPWR": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 95, "precision": 0.1 }, "fields": { "NUM": 15 } } },
                "STARTPWR": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 100, "precision": 0.1 }, "fields": { "NUM": 20 } } },
                "RESP": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 1, "max": 2000, "precision": 1 }, "fields": { "NUM": 45 } } }
              } },
            { "kind": "block", "type": "esp32io_cfg_step4",
              "inputs": {
                "IN1": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "IN2": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "17" } } },
                "IN3": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "18" } } },
                "IN4": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "19" } } },
                "SPT": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 1, "max": 100000, "precision": 0.01 }, "fields": { "NUM": 2048 } } },
                "RPM": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0.1, "max": 10000, "precision": 0.1 }, "fields": { "NUM": 12 } } }
              } },
            { "kind": "block", "type": "esp32io_cfg_stepdir",
              "inputs": {
                "STEP": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "25" } } },
                "DIR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "26" } } },
                "SPT": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 1, "max": 100000, "precision": 0.01 }, "fields": { "NUM": 200 } } },
                "RPM": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0.1, "max": 10000, "precision": 0.1 }, "fields": { "NUM": 60 } } }
              } }
          ]
        },
        {
          "kind": "category",
          "name": "Input",
          "contents": [
            { "kind": "block", "type": "esp32io_get_digital",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "4" } } } } },
            { "kind": "block", "type": "esp32io_wait_digital",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "4" } } } } },
            { "kind": "block", "type": "esp32io_get_analog",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_adc", "fields": { "ESPPIN": "34" } } } } },
            { "kind": "block", "type": "esp32io_get_encoder",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "18" } } } } },
            { "kind": "block", "type": "esp32io_set_encoder",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin", "fields": { "ESPPIN": "18" } } },
                "VALUE": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_position",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } }
              } },
            { "kind": "block", "type": "esp32io_mot_get_speed",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } }
              } },
            { "kind": "block", "type": "esp32io_mot_done",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } }
              } },
            { "kind": "block", "type": "esp32io_mot_stalled",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } }
              } }
          ]
        },
        {
          "kind": "category",
          "name": "Output",
          "contents": [
            { "kind": "block", "type": "esp32io_dout_set",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "13" } } } } },
            { "kind": "block", "type": "esp32io_pwm_set",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "13" } } },
                "VALUE": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 100, "precision": 0.1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_dac_set",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin_dac", "fields": { "ESPPIN": "25" } } },
                "VALUE": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 100, "precision": 0.1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_servo_angle",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "14" } } },
                "VALUE": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 180, "precision": 1 }, "fields": { "NUM": 90 } } }
              } },
            { "kind": "block", "type": "esp32io_servo_speed",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "14" } } },
                "VALUE": { "shadow": { "type": "math_number_constrained", "extraState": { "min": -100, "max": 100, "precision": 1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_power",
              "inputs": {
                "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "PWR": { "shadow": { "type": "math_number_constrained", "extraState": { "min": -100, "max": 100, "precision": 1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_stop",
              "inputs": { "PIN": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } } } },
            { "kind": "block", "type": "esp32io_stop_all" },
            { "kind": "block", "type": "esp32io_mot_speed",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "SPEED": { "shadow": { "type": "math_number_constrained", "extraState": { "min": -100, "max": 100, "precision": 1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_angle",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "VALUE": { "shadow": { "type": "math_number", "fields": { "NUM": 360 } } },
                "SPEED": { "shadow": { "type": "math_number_constrained", "extraState": { "min": -100, "max": 100, "precision": 1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_goto",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "POS": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } },
                "SPEED": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 1, "max": 100, "precision": 1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_time",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "SECS": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 3600, "precision": 0.1 }, "fields": { "NUM": 1 } } },
                "SPEED": { "shadow": { "type": "math_number_constrained", "extraState": { "min": -100, "max": 100, "precision": 1 }, "fields": { "NUM": 50 } } }
              } },
            { "kind": "block", "type": "esp32io_mot_wait",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } }
              } },
            { "kind": "block", "type": "esp32io_mot_set_pos",
              "inputs": {
                "MOTOR": { "shadow": { "type": "esp32io_pin_out", "fields": { "ESPPIN": "16" } } },
                "POS": { "shadow": { "type": "math_number", "fields": { "NUM": 0 } } }
              } }
          ]
        },
        {
          "kind": "category",
          "name": "Misc",
          "contents": [
            { "kind": "block", "type": "esp32io_reset" },
            { "kind": "block", "type": "esp32io_set_name",
              "inputs": { "NAME": { "shadow": { "type": "text", "fields": { "TEXT": "RobotA" } } } } },
            { "kind": "block", "type": "esp32io_watchdog",
              "inputs": { "MS": { "shadow": { "type": "math_number_constrained", "extraState": { "min": 0, "max": 60000, "precision": 1 }, "fields": { "NUM": 1000 } } } } }
          ]
        }
      ]
    }

    /*
    ,
    {
      "kind": "category",
      "name": "SBrick",
      "colour": "#d68700",
      "contents": [
        { "kind": "category", "name": "Motors", "colour": "#d68700", "contents": [
            { "kind": "block", "type": "SB_MotPort" },
            {
              "kind": "block",
              "type": "sbrick_mot_drive",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 255,
                      "precision": 1
                    },
                    "fields": { "NUM": 255 }
                  }
                },
                "DIR": {
                  "shadow": {
                    "type": "SB_dir",
                    "fields": { "NUM": "1" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_mot_power",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                },
                "PWR": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": -255,
                      "max": 255,
                      "precision": 1
                    },
                    "fields": { "NUM": 255 }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_mot_stop",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_mot_brake",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_stop_all",
              "inputs": {
              }
            }
          ]
        },
        { "kind": "category", "name": "Sensors", "colour": "#d68700", "contents": [
            { "kind": "block", "type": "SB_MotPort" },
            { "kind": "block", "type": "SB_AdcChannel" },
            {
              "kind": "block",
              "type": "sbrick_setup_adc_channels",
              "inputs": {
                "CHANNELS": {
                  "block": {
                    "type": "lists_create_with",
                    "extraState": {
                    "itemCount": 1
                  },
                  "inputs": {
                    "ADD0": {
                      "block": {
                        "type": "SB_MotPort",
                        "fields": { "LETTER": "0" }
                        }
                      }
                    }     
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "sbrick_read_adc",
              "inputs": {
                "CHANNEL": {
                   "shadow": {
                    "type": "SB_AdcChannel",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_read_wedo_dist_sensor",
              "inputs": {
                "CHANNEL": {
                   "shadow": {
                    "type": "SB_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_read_wedo_dist_sensor_v2",
              "inputs": {
                "CHANNEL": {
                   "shadow": {
                    "type": "SB_MotPort",
                    "fields": { "LETTER": "0" }
                  }
                }
                
              }
            },
            { "kind": "block", "type": "sbrick_get_voltage" }
            
          ]
        },
        { "kind": "category", "name": "Lights", "colour": "#d68700", "contents": [
            { "kind": "block", "type": "SB_LightPort" },
            {
              "kind": "block",
              "type": "sbrick_set_light_rgb",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_LightPort",
                    "fields": { "LETTER": "0" }
                  }
                },
                "R": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 255,
                      "precision": 1
                    },
                    "fields": { "NUM": 0 }
                  }
                },
                "G": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 255,
                      "precision": 1
                    },
                    "fields": { "NUM": 0 }
                  }
                },
                "B": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 255,
                      "precision": 1
                    },
                    "fields": { "NUM": 0 }
                  }
                }
                
              }
            },
            {
              "kind": "block",
              "type": "sbrick_set_light_rgb_cp",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_LightPort",
                    "fields": { "LETTER": "0" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "sbrick_set_light_rgb_sliders",
              "inputs": {
                "PORTS": {
                  "shadow": {
                    "type": "SB_LightPort",
                    "fields": { "LETTER": "0" }
                  }
                }
              }
            },
            {
              "kind": "block",
              "type": "sbrick_set_light_brightness",
              "inputs": {
                "CHANNEL": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 23,
                      "precision": 1
                    },
                    "fields": { "NUM": 0 }
                  }
                },
                "BRIGHTNESS": {
                  "shadow": {
                    "type": "math_number_constrained",
                    "extraState": {
                      "min": 0,
                      "max": 255,
                      "precision": 1
                    },
                    "fields": { "NUM": 255 }
                  }
                }
                
              }
            }
					]
				},
        { "kind": "category", "name": "Misc", "colour": "#d68700", "contents": [
            { "kind": "block", "type": "sbrick_get_name" },
            {
              "kind": "block",
              "type": "sbrick_set_name",
              "inputs": {
                "SBRICKNAME": {
                  "shadow": {
                    "type": "text",
                    "fields": { "TEXT": "SBrick" }
                  }
                }
              }            
            }
          ]
        }        
      ]
    }
    */

  ]
};

export default toolbox;