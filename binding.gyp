{
  "targets": [
    {
      "target_name": "adl_native",
      "cflags!": ["-fno-exceptions"],
      "cflags_cc!": ["-fno-exceptions"],
      "cflags_cc": ["-std=c++20"],
      "sources": [
        "src/native/addon.cpp",
        "src/native/lexer_wrapper.cpp",
        "src/native/parser_wrapper.cpp",
        "src/native/analyzer_wrapper.cpp",


        "dependencies/ADLParser/src/alil_converter.cpp",
        "dependencies/ADLParser/src/alil.cpp",
        "dependencies/ADLParser/src/ast_visitor.cpp",
        "dependencies/ADLParser/src/config.cpp",
        "dependencies/ADLParser/src/exceptions.cpp",
        "dependencies/ADLParser/src/lexer.cpp",
        "dependencies/ADLParser/src/node.cpp",
        "dependencies/ADLParser/src/parser.cpp",    
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")",
        "dependencies/ADLParser/src/include",
        "src/native"
      ],
      "defines": [
        "NAPI_VERSION=8",
        "NAPI_DISABLE_CPP_EXCEPTIONS",
        "NODE_ADDON_API_DISABLE_DEPRECATED"
      ],
      "conditions": [
        ["OS=='linux'", {
          "cflags_cc": ["-std=c++20", "-fPIC", "-fexceptions"],
          "ldflags": ["-Wl,-z,now"]
        }],
        ["OS=='mac'", {
          "xcode_settings": {
            "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
            "CLANG_CXX_LIBRARY": "libc++",
            "CLANG_CXX_LANGUAGE_STANDARD": "c++20",
            "MACOSX_DEPLOYMENT_TARGET": "10.15"
          }
        }],
        ["OS=='win'", {
          "msvs_settings": {
            "VCCLCompilerTool": {
              "ExceptionHandling": 1,
              "AdditionalOptions": ["/std:c++20", "/EHsc"]
            }
          },
          "defines": ["_HAS_EXCEPTIONS=1"]
        }]
      ]
    }
  ]
}