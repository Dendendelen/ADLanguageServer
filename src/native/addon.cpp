#include <napi.h>
#include "lexer_wrapper.hpp"
#include "parser_wrapper.hpp"

// Include ADL headers directly to access enums and macros
#include "tokens.hpp"
#include "node.hpp"

Napi::Object Init(Napi::Env env, Napi::Object exports) {
    // Module version
    exports.Set("version", Napi::String::New(env, "1.0.0"));
    
    // Initialize wrapper classes
    LexerWrapper::Init(env, exports);
    ParserWrapper::Init(env, exports);
    
    // Export Token_type enum directly using X-macro
    Napi::Object tokenTypes = Napi::Object::New(env);
    
#define EXPORT_TOKEN_TYPE(NAME) \
    tokenTypes.Set(#NAME, Napi::Number::New(env, static_cast<int>(Token_type::NAME)));
    
    TOKEN_LIST(EXPORT_TOKEN_TYPE)
    
#undef EXPORT_TOKEN_TYPE
    
    exports.Set("TokenType", tokenTypes);
    
    // Export AST_type enum directly using X-macro
    Napi::Object astTypes = Napi::Object::New(env);
    
#define EXPORT_AST_TYPE(ENUM, NAME) \
    astTypes.Set(#ENUM, Napi::Number::New(env, static_cast<int>(AST_type::ENUM)));
    
    AST_NODE_LIST(EXPORT_AST_TYPE)
    
#undef EXPORT_AST_TYPE
    
    exports.Set("AstType", astTypes);
    
    return exports;
}

NODE_API_MODULE(adl_native, Init)